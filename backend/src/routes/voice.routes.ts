import { Router } from "express";
import { z } from "zod";
import multer from "multer";
import { authenticate } from "../middleware/auth";
import { sendSuccess, sendError } from "../utils/response";
import { AppError } from "../middleware/error-handler";
import { transcribeAudio, generateSpeech, getAvailableVoices } from "../services/voice.service";
import { emitToUser } from "../websocket";

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

export const voiceRoutes = Router();
voiceRoutes.use(authenticate);

voiceRoutes.post("/transcribe", upload.single("audio"), async (req, res, next) => {
  try {
    const file = req.file;
    if (!file) throw new AppError(400, "VALIDATION_ERROR", "Audio file required");

    const result = await transcribeAudio(file.buffer, file.mimetype);
    emitToUser(req.user!.sub, "voice:transcribed", { text: result.text, duration_sec: result.durationSec });
    return sendSuccess(res, { text: result.text, duration_sec: result.durationSec });
  } catch (err) {
    next(err);
  }
});

voiceRoutes.post("/speak", async (req, res, next) => {
  try {
    const data = z.object({
      text: z.string().min(1).max(2000),
      voice: z.enum(["alloy", "echo", "fable", "onyx", "nova", "shimmer"]).default("alloy"),
    }).parse(req.body);

    const audio = await generateSpeech(data.text, data.voice);
    if (audio.length === 0) {
      return sendError(res, 503, "TTS_UNAVAILABLE", "TTS not configured — add OPENAI_API_KEY");
    }

    res.set("Content-Type", "audio/ogg");
    res.set("Content-Length", audio.length.toString());
    return res.send(audio);
  } catch (err) {
    next(err);
  }
});

voiceRoutes.get("/voices", async (_req, res, next) => {
  try {
    const voices = await getAvailableVoices();
    return sendSuccess(res, { voices });
  } catch (err) {
    next(err);
  }
});
