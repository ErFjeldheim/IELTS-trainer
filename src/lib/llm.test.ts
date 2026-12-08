import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { detectOpenRouterAudioFormat, getProviderChain } from "./llm";

describe("LLM audio format detection", () => {
  it("normalizes browser MediaRecorder MIME types for OpenRouter input_audio", () => {
    assert.equal(detectOpenRouterAudioFormat("audio/webm;codecs=opus", "speaking.webm"), "webm");
    assert.equal(detectOpenRouterAudioFormat("audio/mp4", "speaking.m4a"), "m4a");
    assert.equal(detectOpenRouterAudioFormat("audio/ogg", "clip.ogg"), "ogg");
    assert.equal(detectOpenRouterAudioFormat("audio/wav", "clip.wav"), "wav");
    assert.equal(detectOpenRouterAudioFormat("audio/mpeg", "clip.mp3"), "mp3");
    assert.equal(detectOpenRouterAudioFormat("", "unknown"), "webm");
  });
});

describe("LLM hybrid routing", () => {
  it("routes generate tier through free Muse Ember 1.1 -> free Groq -> paid Muse Ember", () => {
    const prevOr = process.env.OPENROUTER_API_KEY;
    const prevGroq = process.env.GROQ_API_KEY;
    const prevModel = process.env.OPENROUTER_MODEL;
    const prevEvalModel = process.env.OPENROUTER_EVAL_MODEL;

    try {
      process.env.OPENROUTER_API_KEY = "test-or-key";
      process.env.GROQ_API_KEY = "test-groq-key";
      delete process.env.OPENROUTER_MODEL;
      delete process.env.OPENROUTER_EVAL_MODEL;

      const genChain = getProviderChain("generate");
      assert.deepEqual(
        genChain.map((t) => `${t.provider}/${t.model}`),
        [
          "openrouter/meta/muse-ember-1.1:free",
          "groq/llama-3.3-70b-versatile",
          "groq/openai/gpt-oss-120b",
          "openrouter/meta/muse-ember",
        ]
      );
      assert.equal(genChain[0]?.reasoningEffort, "low");

      const evalChain = getProviderChain("evaluate");
      assert.deepEqual(
        evalChain.map((t) => `${t.provider}/${t.model}`),
        [
          "openrouter/openai/gpt-6.2-sol",
          "openrouter/google/gemini-4-hydrogen",
          "openrouter/meta/muse-ember-1.1:free",
          "groq/llama-3.3-70b-versatile",
          "groq/openai/gpt-oss-120b",
        ]
      );
      assert.equal(evalChain[0]?.reasoningEffort, "high");
      assert.equal(evalChain[2]?.reasoningEffort, "high");
    } finally {
      if (prevOr === undefined) delete process.env.OPENROUTER_API_KEY;
      else process.env.OPENROUTER_API_KEY = prevOr;
      if (prevGroq === undefined) delete process.env.GROQ_API_KEY;
      else process.env.GROQ_API_KEY = prevGroq;
      if (prevModel === undefined) delete process.env.OPENROUTER_MODEL;
      else process.env.OPENROUTER_MODEL = prevModel;
      if (prevEvalModel === undefined) delete process.env.OPENROUTER_EVAL_MODEL;
      else process.env.OPENROUTER_EVAL_MODEL = prevEvalModel;
    }
  });
});
