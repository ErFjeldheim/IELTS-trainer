import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { detectOpenRouterAudioFormat } from "./llm";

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
