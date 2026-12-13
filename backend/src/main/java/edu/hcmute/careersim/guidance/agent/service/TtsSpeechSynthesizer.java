package edu.hcmute.careersim.guidance.agent.service;

/** Bounded external text-to-speech synthesis abstraction for Jobi voice playback. */
public interface TtsSpeechSynthesizer {
    byte[] synthesizeMp3(String apiKey, String model, String voice, String text);
}
