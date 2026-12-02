/**
 * ZeroStateAudioController — owns every sound cue of the trainer.
 * Inputs: the six synthesized WAVs in Assets/GeneratedSFX (wired in the Inspector).
 * Must not: decide when a cue plays; ZeroStateMain calls the play/stop methods.
 */

type Cue = "hum" | "pulse" | "clunk" | "hiss" | "thud" | "alarm" | "buzz"

@component
export class ZeroStateAudioController extends BaseScriptComponent {
  @ui.label('<span style="color: #60A5FA;">ZeroStateAudioController – sound cues</span>')
  @ui.separator
  @ui.group_start("References")
  @input
  @hint("Looping motor hum while the press runs")
  @allowUndefined
  motorHum: AudioTrackAsset

  @input
  @hint("Looping low pulse after STOP while energy remains")
  @allowUndefined
  lowPulse: AudioTrackAsset

  @input
  @hint("Clunk when a lock is applied")
  @allowUndefined
  clunk: AudioTrackAsset

  @input
  @hint("Hiss when the bleed valve releases pressure")
  @allowUndefined
  hiss: AudioTrackAsset

  @input
  @hint("Thud when the safety block snaps under the ram")
  @allowUndefined
  thud: AudioTrackAsset

  @input
  @hint("Alarm when Try start is pressed too early")
  @allowUndefined
  alarm: AudioTrackAsset
  @ui.group_end

  @ui.separator
  @ui.group_start("Settings")
  @input
  @hint("Volume of the motor hum (0-1)")
  @widget(new SliderWidget(0, 1, 0.05))
  humVolume: number = 0.6

  @input
  @hint("Volume of the low pulse after STOP (0-1)")
  @widget(new SliderWidget(0, 1, 0.05))
  pulseVolume: number = 0.5

  @input
  @hint("Volume of one-shot cues: clunk, hiss, thud, alarm (0-1)")
  @widget(new SliderWidget(0, 1, 0.05))
  effectsVolume: number = 0.9

  @input
  @hint("Volume of the short wrong-order buzz (a cut of the alarm track, 0-1)")
  @widget(new SliderWidget(0, 1, 0.05))
  buzzVolume: number = 0.4

  @input
  @hint("Length of the wrong-order buzz, in seconds")
  @widget(new SliderWidget(0.1, 1.5, 0.05))
  buzzSeconds: number = 0.7
  @ui.group_end

  private players: Partial<Record<Cue, AudioComponent>> = {}
  private buzzStop: DelayedCallbackEvent
  private startCounts: Partial<Record<Cue, number>> = {}

  onAwake(): void {
    this.players.hum = this.makePlayer("MotorHum", this.motorHum, this.humVolume, Audio.PlaybackMode.LowPower)
    this.players.pulse = this.makePlayer("LowPulse", this.lowPulse, this.pulseVolume, Audio.PlaybackMode.LowPower)
    this.players.clunk = this.makePlayer("Clunk", this.clunk, this.effectsVolume, Audio.PlaybackMode.LowLatency)
    this.players.hiss = this.makePlayer("Hiss", this.hiss, this.effectsVolume, Audio.PlaybackMode.LowLatency)
    this.players.thud = this.makePlayer("Thud", this.thud, this.effectsVolume, Audio.PlaybackMode.LowLatency)
    this.players.alarm = this.makePlayer("Alarm", this.alarm, this.effectsVolume, Audio.PlaybackMode.LowLatency)
    this.players.buzz = this.makePlayer("Buzz", this.alarm, this.buzzVolume, Audio.PlaybackMode.LowLatency)
    this.buzzStop = this.createEvent("DelayedCallbackEvent")
    this.buzzStop.bind(() => this.stop("buzz"))
  }

  private makePlayer(
    name: string,
    track: AudioTrackAsset | undefined,
    volume: number,
    mode: Audio.PlaybackMode
  ): AudioComponent | undefined {
    if (!track) {
      print(`[ZeroState] Audio track ${name} not wired; that cue is silent.`)
      return undefined
    }
    const obj = global.scene.createSceneObject(name)
    obj.setParent(this.getSceneObject())
    const audio = obj.createComponent("Component.AudioComponent") as AudioComponent
    audio.audioTrack = track
    audio.volume = volume
    audio.playbackMode = mode
    return audio
  }

  private play(cue: Cue, loops: number): void {
    const p = this.players[cue]
    if (!p) return
    if (p.isPlaying()) p.stop(false)
    p.play(loops)
    this.startCounts[cue] = (this.startCounts[cue] ?? 0) + 1
  }

  private stop(cue: Cue): void {
    const p = this.players[cue]
    if (p && p.isPlaying()) p.stop(false)
  }

  /** How many times this cue has started playing (a wired track only). */
  getStartCount(cue: Cue): number {
    return this.startCounts[cue] ?? 0
  }

  isPlaying(cue: Cue): boolean {
    const p = this.players[cue]
    return p ? p.isPlaying() : false
  }

  startHum(): void {
    this.play("hum", -1)
  }
  stopHum(): void {
    this.stop("hum")
  }
  startPulse(): void {
    this.play("pulse", -1)
  }
  stopPulse(): void {
    this.stop("pulse")
  }
  playClunk(): void {
    this.play("clunk", 1)
  }
  playHiss(): void {
    this.play("hiss", 1)
  }
  playThud(): void {
    this.play("thud", 1)
  }
  playAlarm(): void {
    this.play("alarm", 1)
  }
  /** Short, quieter cut of the alarm: "not yet" feedback for a wrong-order action. */
  playBuzz(): void {
    this.play("buzz", 1)
    this.buzzStop.reset(this.buzzSeconds)
  }
  stopAll(): void {
    ;(["hum", "pulse", "clunk", "hiss", "thud", "alarm", "buzz"] as Cue[]).forEach((c) => this.stop(c))
  }
}
