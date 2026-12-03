
import { Injectable } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class NotificationSoundService {

  private audioContext: AudioContext | null = null;

  // Store one pending sound when browser blocks audio
  private pendingChime = false;

  constructor() {

    if (typeof document === 'undefined') {
      return;
    }

    // Enable sound after any user interaction
    // No test sound will play unnecessarily

    document.addEventListener(
      'pointerdown',
      () => this.prepareAudio(),
      { capture: true }
    );

    document.addEventListener(
      'keydown',
      () => this.prepareAudio(),
      { capture: true }
    );
  }

  // ==========================================
  // CREATE AUDIO CONTEXT
  // ==========================================

  private getAudioContext(): AudioContext | null {

    if (
      typeof window === 'undefined' ||
      typeof AudioContext === 'undefined'
    ) {
      return null;
    }

    try {

      if (!this.audioContext) {
        this.audioContext = new AudioContext();
      }

      return this.audioContext;

    } catch (error) {

      console.error(
        'Notification audio initialization failed:',
        error
      );

      return null;
    }
  }

  // ==========================================
  // PREPARE BROWSER AUDIO
  // ==========================================

  private prepareAudio(): void {

    const context = this.getAudioContext();

    if (!context) {
      return;
    }

    if (context.state === 'running') {

      this.playPendingChime(context);
      return;
    }

    if (context.state === 'suspended') {

      void context.resume()
        .then(() => {
          this.playPendingChime(context);
        })
        .catch(error => {
          console.warn(
            'Browser blocked notification sound:',
            error
          );
        });
    }
  }

  // ==========================================
  // UNLOCK AUDIO WITHOUT TEST SOUND
  // ==========================================

  unlock(): void {

    // Clicking bell must not generate
    // a new test sound.

    // Only an already pending notification
    // can produce sound after audio is enabled.

    this.prepareAudio();
  }

  // ==========================================
  // PLAY SOUND FOR A NOTIFICATION
  // ==========================================

  play(): void {

    const context = this.getAudioContext();

    if (!context) {
      return;
    }

    // Browser already permits audio
    if (context.state === 'running') {

      this.pendingChime = false;

      this.playChime(context);

      return;
    }

    // Browser has not allowed audio yet.
    // Remember one pending notification sound.

    this.pendingChime = true;

    console.log(
      'Notification sound pending browser permission'
    );
  }

  // ==========================================
  // PLAY SAVED NOTIFICATION SOUND
  // ==========================================

  private playPendingChime(
    context: AudioContext
  ): void {

    if (
      !this.pendingChime ||
      context.state !== 'running'
    ) {
      return;
    }

    // Clear first to prevent duplicate playback
    this.pendingChime = false;

    this.playChime(context);
  }

  // ==========================================
  // TWO-TONE NOTIFICATION SOUND
  // ==========================================

  private playChime(
    context: AudioContext
  ): void {

    try {

      const start = context.currentTime + 0.01;

      this.playTone(
        context,
        660,
        start,
        0.20
      );

      this.playTone(
        context,
        880,
        start + 0.17,
        0.26
      );

    } catch (error) {

      console.error(
        'Notification sound playback failed:',
        error
      );
    }
  }

  // ==========================================
  // GENERATE NOTIFICATION TONE
  // ==========================================

  private playTone(
    context: AudioContext,
    frequency: number,
    start: number,
    duration: number
  ): void {

    const oscillator = context.createOscillator();

    const gain = context.createGain();

    oscillator.type = 'triangle';

    oscillator.frequency.setValueAtTime(
      frequency,
      start
    );

    gain.gain.setValueAtTime(
      0.0001,
      start
    );

    // Notification sound volume
    gain.gain.exponentialRampToValueAtTime(
      0.18,
      start + 0.025
    );

    // Smooth fade out
    gain.gain.exponentialRampToValueAtTime(
      0.0001,
      start + duration
    );

    oscillator.connect(gain);

    gain.connect(context.destination);

    oscillator.start(start);

    oscillator.stop(start + duration);

    oscillator.onended = () => {
      oscillator.disconnect();
      gain.disconnect();
    };
  }
}
