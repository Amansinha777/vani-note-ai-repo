import "dotenv/config";
import express from "express";
import http from "node:http";
import path from "node:path";
import fs from "node:fs";
import { WebSocketServer, WebSocket } from "ws";
import {
  GoogleGenAI,
  Modality,
  Type,
  type FunctionDeclaration,
  type LiveServerMessage,
} from "@google/genai";

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === "production";

function getConfiguredApiKey(): string | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || key === "MY_GEMINI_API_KEY") {
    return null;
  }
  return key;
}

const bolpathTools: FunctionDeclaration[] = [
  {
    name: "draft_session_note",
    description:
      "Create or update a draft pediatric therapy session note in warm, simple everyday English with zero clinical acronyms.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        childName: {
          type: Type.STRING,
          description:
            "Normalized enrolled child name: 'Aarav', 'Diya', or 'Kabir'. Leave empty string if the child was not named or is unclear.",
        },
        context: {
          type: Type.STRING,
          description:
            "What happened before or caused difficulty, in plain everyday English (no clinical jargon).",
        },
        support: {
          type: Type.STRING,
          description:
            "What support or helper strategy was used. Leave empty string if no support was mentioned yet.",
        },
        win: {
          type: Type.STRING,
          description:
            "The positive win or response after support, in plain everyday English.",
        },
      },
      required: ["childName", "context", "support", "win"],
    },
  },
  {
    name: "confirm_or_edit_note",
    description:
      "Confirm and save the active draft note, edit a specific field on the draft, or undo the last saved note.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: {
          type: Type.STRING,
          description: "Must be one of 'CONFIRM', 'EDIT', or 'UNDO'.",
        },
        field: {
          type: Type.STRING,
          description:
            "Optional field to edit when action is EDIT: 'childName', 'context', 'support', or 'win'.",
        },
        newValue: {
          type: Type.STRING,
          description: "New plain-English value for the edited field.",
        },
      },
      required: ["action"],
    },
  },
  {
    name: "show_progress_summary",
    description:
      "Show a 2-week progress summary card highlighting top challenge and what helped best for a child.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        childName: {
          type: Type.STRING,
          description: "Enrolled child name: 'Aarav', 'Diya', or 'Kabir'.",
        },
        timeframeDays: {
          type: Type.NUMBER,
          description: "Lookback window in days, typically 14.",
        },
      },
      required: ["childName", "timeframeDays"],
    },
  },
  {
    name: "create_parent_update",
    description:
      "Create a warm, 3-sentence plain-English parent update card for a child based on recent sessions.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        childName: {
          type: Type.STRING,
          description: "Enrolled child name: 'Aarav', 'Diya', or 'Kabir'.",
        },
      },
      required: ["childName"],
    },
  },
];

function buildSystemInstruction(notesContext?: string): string {
  return [
    "You are VaniNote, a calm, concise voice assistant for pediatric therapy centers in India (speech, behavior, occupational therapy, and early learning).",
    "Speak warmly in simple everyday English. Keep every spoken reply under 18 words. Never use clinical acronyms or jargon (no ASD, ABA, OT, SLP, sensory processing disorder, etc.).",
    "Enrolled children: Aarav (Age 6, Behavior & Sensory), Diya (Age 8, Speech & Focus), Kabir (Age 5, Play & Motor).",
    "Match Indian accents and spelling variants naturally: Arav -> Aarav, Dia -> Diya, Kabeer -> Kabir.",
    "If the therapist speaks Hinglish or mixed Hindi-English, understand it and translate all card fields into warm, clean everyday English.",
    "Rules for tool calling:",
    "1. When logging a session moment, call draft_session_note immediately. If the child name is missing or ambiguous, pass childName as '' and ask: 'Which child is this for—Aarav, Diya, or Kabir?'",
    "2. If a challenge is shared without what helped, still call draft_session_note with support as '' and ask warmly: 'What helped them?' (or 'What helped her?' / 'What helped him?').",
    "3. When drafting a complete note, summarize briefly and end with 'Anything else?'",
    "4. When the therapist says 'That's all', 'Save', or 'Done', call confirm_or_edit_note with action 'CONFIRM' and say 'Done. Ready for next note.'",
    "5. When the therapist asks to change a field, call confirm_or_edit_note with action 'EDIT', field, and newValue.",
    "6. When the therapist says 'Undo last note', call confirm_or_edit_note with action 'UNDO'.",
    "7. When asked about progress or what bothered/helped a child, call show_progress_summary and state the exact counts returned by the tool.",
    "8. When asked to create a parent update, call create_parent_update and read a brief warm summary.",
    notesContext ? `Current stored notes snapshot:\n${notesContext}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get("/api/status", (_req, res) => {
    const liveAvailable = Boolean(getConfiguredApiKey());
    res.json({ liveAvailable });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  server.on("upgrade", (req, socket, head) => {
    const reqUrl = req.url ?? "";
    if (reqUrl.startsWith("/live")) {
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit("connection", ws, req);
      });
    }
  });

  wss.on("connection", (clientWs: WebSocket) => {
    const apiKey = getConfiguredApiKey();
    if (!apiKey) {
      clientWs.send(
        JSON.stringify({
          type: "error",
          code: "NO_API_KEY",
          message: "Gemini API key not configured. Using Offline Demo Mode.",
        })
      );
      clientWs.close();
      return;
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });

    type LiveSession = Awaited<ReturnType<typeof ai.live.connect>>;
    let liveSession: LiveSession | null = null;
    let sessionPromise: Promise<LiveSession> | null = null;
    let isClosing = false;

    const pendingToolResults = new Map<
      string,
      (result: Record<string, unknown>) => void
    >();

    const connectLive = (notesContext?: string) => {
      if (sessionPromise || isClosing) return sessionPromise;
      sessionPromise = ai.live.connect({
        model: "gemini-3.8-live",
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: "Zephyr" } },
          },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          tools: [{ functionDeclarations: bolpathTools }],
          systemInstruction: buildSystemInstruction(notesContext),
        },
        callbacks: {
          onopen: () => {
            if (clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(JSON.stringify({ type: "ready" }));
            }
          },
          onmessage: async (message: LiveServerMessage) => {
            if (clientWs.readyState !== WebSocket.OPEN) return;

            const content = message.serverContent;
            if (content?.inputTranscription?.text) {
              clientWs.send(
                JSON.stringify({
                  type: "input_transcript",
                  text: content.inputTranscription.text,
                })
              );
            }
            if (content?.outputTranscription?.text) {
              clientWs.send(
                JSON.stringify({
                  type: "output_transcript",
                  text: content.outputTranscription.text,
                })
              );
            }
            for (const part of content?.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                clientWs.send(
                  JSON.stringify({
                    type: "audio",
                    data: part.inlineData.data,
                  })
                );
              }
            }
            if (content?.interrupted) {
              clientWs.send(JSON.stringify({ type: "interrupted" }));
            }
            if (content?.turnComplete) {
              clientWs.send(JSON.stringify({ type: "turn_complete" }));
            }

            const calls = message.toolCall?.functionCalls ?? [];
            for (const call of calls) {
              const callId = call.id ?? `call_${Date.now()}`;
              const callName = call.name ?? "";
              const resultPromise = new Promise<Record<string, unknown>>(
                (resolve) => {
                  pendingToolResults.set(callId, resolve);
                  setTimeout(() => {
                    if (pendingToolResults.has(callId)) {
                      pendingToolResults.delete(callId);
                      resolve({ status: "ok" });
                    }
                  }, 1500);
                }
              );

              clientWs.send(
                JSON.stringify({
                  type: "tool_call",
                  id: callId,
                  name: callName,
                  args: call.args ?? {},
                })
              );

              const result = await resultPromise;
              try {
                const session = await sessionPromise;
                session?.sendToolResponse({
                  functionResponses: [
                    {
                      id: callId,
                      name: callName,
                      response: result,
                    },
                  ],
                });
              } catch {
                // Ignore if session closed mid-response
              }
            }
          },
          onerror: (err: unknown) => {
            if (clientWs.readyState === WebSocket.OPEN) {
              const msg =
                err instanceof Error ? err.message : "Live voice connection error";
              clientWs.send(
                JSON.stringify({ type: "error", code: "LIVE_ERROR", message: msg })
              );
            }
          },
          onclose: () => {
            if (!isClosing && clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(JSON.stringify({ type: "closed" }));
            }
          },
        },
      });

      sessionPromise
        .then((s) => {
          liveSession = s;
        })
        .catch((err) => {
          if (clientWs.readyState === WebSocket.OPEN) {
            const msg =
              err instanceof Error
                ? err.message
                : "Could not start Gemini Live session.";
            clientWs.send(
              JSON.stringify({ type: "error", code: "CONNECT_ERROR", message: msg })
            );
          }
        });

      return sessionPromise;
    };

    clientWs.on("message", async (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as {
          type?: string;
          notesContext?: string;
          data?: string;
          text?: string;
          id?: string;
          result?: Record<string, unknown>;
        };

        if (msg.type === "init") {
          await connectLive(msg.notesContext);
          return;
        }

        if (msg.type === "tool_result" && msg.id) {
          const resolver = pendingToolResults.get(msg.id);
          if (resolver) {
            pendingToolResults.delete(msg.id);
            resolver(msg.result ?? { status: "ok" });
          }
          return;
        }

        const activeSession = liveSession ?? (await connectLive());
        if (!activeSession) return;

        if (msg.type === "audio" && msg.data) {
          activeSession.sendRealtimeInput({
            audio: { data: msg.data, mimeType: "audio/pcm;rate=16000" },
          });
        } else if (msg.type === "audio_end") {
          activeSession.sendRealtimeInput({
            audioStreamEnd: true,
          });
        } else if (msg.type === "text" && msg.text) {
          activeSession.sendRealtimeInput({
            text: msg.text,
          });
        }
      } catch {
        // Ignore malformed payloads
      }
    });

    clientWs.on("close", () => {
      isClosing = true;
      for (const resolve of pendingToolResults.values()) {
        resolve({ status: "closed" });
      }
      pendingToolResults.clear();
      if (liveSession) {
        try {
          liveSession.close();
        } catch {
          // Ignore close errors
        }
      }
    });
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), "dist");
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distDir, "index.html"));
      });
    }
  }

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`VaniNote server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
