import { useEffect, useState } from 'react';
import {
  getAudioSettings,
  getNowPlaying,
  playSfxPreviewChime,
  playUiPopupEnter,
  playUiPopupLeave,
  playUiTabSelect,
  setMusicVolume,
  setSfxVolume,
  subscribeAudioSettings,
  subscribeNowPlaying,
  toggleBackgroundPlay,
  toggleMusicMuted,
  toggleSfxMuted,
  type AudioSettings,
  type NowPlayingInfo,
} from '../utils/audio';
import {
  ANIM_SPEED_MAX,
  ANIM_SPEED_MIN,
  ANIM_SPEED_STEP,
  formatAnimSpeed,
  getAnimSpeed,
  setAnimSpeed,
  subscribeAnimSpeed,
} from '../utils/animSpeed';
import {
  getBorderShineEnabled,
  isIosTiltPermissionNeeded,
  requestTiltShinePermission,
  setBorderShineEnabled,
  subscribeBorderShineSettings,
} from '../utils/borderShineController';
import { SpriteActionButton } from './SpriteActionButton';

function SpeakerSvg({ muted }: { muted: boolean }) {
  if (muted) {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
        <line x1="22" y1="9" x2="16" y2="15" />
        <line x1="16" y1="9" x2="22" y2="15" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
      <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
      <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
    </svg>
  );
}

function MusicNoteSvg({ muted }: { muted: boolean }) {
  if (muted) {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M9 18V5l12-2v13" />
        <circle cx="6" cy="18" r="3" />
        <circle cx="18" cy="16" r="3" />
        <line x1="2" y1="2" x2="22" y2="22" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 18V5l12-2v13" />
      <circle cx="6" cy="18" r="3" />
      <circle cx="18" cy="16" r="3" />
    </svg>
  );
}

export function useAudioSettings(): AudioSettings {
  const [state, setState] = useState<AudioSettings>(() => getAudioSettings());
  useEffect(() => subscribeAudioSettings(setState), []);
  return state;
}

export function useNowPlaying(): NowPlayingInfo | null {
  const [nowPlaying, setNowPlaying] = useState<NowPlayingInfo | null>(() => getNowPlaying());
  useEffect(() => subscribeNowPlaying(setNowPlaying), []);
  return nowPlaying;
}

export function useAnimSpeed(): number {
  const [speed, setSpeed] = useState<number>(() => getAnimSpeed());
  useEffect(() => subscribeAnimSpeed(setSpeed), []);
  return speed;
}

export function useBorderShineEnabled(): boolean {
  const [enabled, setEnabled] = useState<boolean>(() => getBorderShineEnabled());
  useEffect(() => {
    const sync = () => setEnabled(getBorderShineEnabled());
    return subscribeBorderShineSettings(sync);
  }, []);
  return enabled;
}

function SpeedBoltSvg() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
    </svg>
  );
}

export function AnimSpeedSliderRow() {
  const speed = useAnimSpeed();
  const pct = Math.round(((speed - ANIM_SPEED_MIN) / (ANIM_SPEED_MAX - ANIM_SPEED_MIN)) * 100);

  return (
    <div className="audio-slider-row anim-speed-slider-row" data-testid="anim-speed-row">
      <button
        type="button"
        className={`audio-mute-toggle anim-speed-reset ${speed === 1.0 ? 'is-default' : ''}`}
        data-testid="btn-reset-anim-speed"
        aria-label="Reset animation speed to 1.0x"
        title="Reset to 1.0x"
        onClick={() => {
          playUiTabSelect();
          setAnimSpeed(1.0);
        }}
      >
        <SpeedBoltSvg />
      </button>
      <div className="audio-slider-main">
        <div className="audio-slider-head">
          <label htmlFor="anim-speed-slider" className="audio-slider-label">
            Animation Speed
          </label>
          <span className="audio-slider-val" data-testid="anim-speed-value">
            {formatAnimSpeed(speed)}
          </span>
        </div>
        <input
          id="anim-speed-slider"
          type="range"
          min={ANIM_SPEED_MIN}
          max={ANIM_SPEED_MAX}
          step={ANIM_SPEED_STEP}
          value={speed}
          data-testid="slider-anim-speed"
          className="audio-range is-speed"
          style={{ ['--range-pct' as string]: `${pct}%` }}
          onChange={(e) => setAnimSpeed(parseFloat(e.target.value))}
          onPointerUp={() => playUiTabSelect()}
        />
      </div>
    </div>
  );
}

interface AudioIconButtonProps {
  onClick: () => void;
  className?: string;
  testId?: string;
}

export function AudioIconButton({ onClick, className = '', testId = 'btn-audio-settings' }: AudioIconButtonProps) {
  const audio = useAudioSettings();
  const allMuted = (audio.musicMuted || audio.musicVolume <= 0) && (audio.sfxMuted || audio.sfxVolume <= 0);
  return (
    <button
      type="button"
      className={`audio-icon-btn ${allMuted ? 'is-muted' : ''} ${className}`.trim()}
      data-testid={testId}
      aria-label="Audio settings"
      title="Audio settings"
      onClick={onClick}
    >
      <SpeakerSvg muted={allMuted} />
    </button>
  );
}

export function AudioSlidersBlock() {
  const audio = useAudioSettings();
  const nowPlaying = useNowPlaying();
  const borderShineEnabled = useBorderShineEnabled();
  const musicPct = audio.musicMuted ? 0 : Math.round(audio.musicVolume * 100);
  const sfxPct = audio.sfxMuted ? 0 : Math.round(audio.sfxVolume * 100);

  return (
    <div className="audio-sliders-block" data-testid="audio-sliders-block">
      <div className="now-playing-row" data-testid="now-playing-row">
        <span className="now-playing-prefix">Now playing</span>
        <span
          className="now-playing-track"
          data-testid="now-playing-label"
          title={nowPlaying ? nowPlaying.label : 'None'}
        >
          {nowPlaying ? nowPlaying.label : 'None'}
        </span>
      </div>

      <div className="audio-slider-row">
        <button
          type="button"
          className={`audio-mute-toggle ${musicPct === 0 ? 'is-muted' : ''}`}
          data-testid="toggle-mute-music"
          aria-label={audio.musicMuted ? 'Unmute music' : 'Mute music'}
          aria-pressed={audio.musicMuted}
          onClick={() => {
            playUiTabSelect();
            toggleMusicMuted();
          }}
        >
          <MusicNoteSvg muted={musicPct === 0} />
        </button>
        <div className="audio-slider-main">
          <div className="audio-slider-head">
            <label htmlFor="music-volume-slider" className="audio-slider-label">
              Music
            </label>
            <span className="audio-slider-val" data-testid="music-volume-value">
              {musicPct}%
            </span>
          </div>
          <input
            id="music-volume-slider"
            type="range"
            min={0}
            max={100}
            step={1}
            value={musicPct}
            data-testid="slider-music-volume"
            className="audio-range is-music"
            style={{ ['--range-pct' as string]: `${musicPct}%` }}
            onChange={(e) => setMusicVolume(Number(e.target.value) / 100)}
          />
        </div>
      </div>

      <div className="audio-slider-row">
        <button
          type="button"
          className={`audio-mute-toggle ${sfxPct === 0 ? 'is-muted' : ''}`}
          data-testid="toggle-mute-sfx"
          aria-label={audio.sfxMuted ? 'Unmute sound effects' : 'Mute sound effects'}
          aria-pressed={audio.sfxMuted}
          onClick={() => {
            const wasMuted = audio.sfxMuted;
            toggleSfxMuted();
            if (wasMuted) playSfxPreviewChime();
          }}
        >
          <SpeakerSvg muted={sfxPct === 0} />
        </button>
        <div className="audio-slider-main">
          <div className="audio-slider-head">
            <label htmlFor="sfx-volume-slider" className="audio-slider-label">
              Sound Effects
            </label>
            <span className="audio-slider-val" data-testid="sfx-volume-value">
              {sfxPct}%
            </span>
          </div>
          <input
            id="sfx-volume-slider"
            type="range"
            min={0}
            max={100}
            step={1}
            value={sfxPct}
            data-testid="slider-sfx-volume"
            className="audio-range is-sfx"
            style={{ ['--range-pct' as string]: `${sfxPct}%` }}
            onChange={(e) => setSfxVolume(Number(e.target.value) / 100)}
            onPointerUp={() => playSfxPreviewChime()}
            onKeyUp={() => playSfxPreviewChime()}
          />
        </div>
      </div>

      <div className="audio-bg-toggle-row">
        <div className="audio-bg-toggle-copy">
          <span className="audio-bg-toggle-label" id="bg-play-label">
            Background Play
          </span>
          <span className="audio-bg-toggle-desc">
            Keep audio playing in other tabs
          </span>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={audio.backgroundPlay}
          aria-labelledby="bg-play-label"
          data-testid="toggle-background-play"
          className={`audio-switch-btn ${audio.backgroundPlay ? 'is-on' : 'is-off'}`}
          onClick={() => {
            playUiTabSelect();
            toggleBackgroundPlay();
          }}
        >
          <span className="audio-switch-track" aria-hidden="true">
            <span className="audio-switch-thumb" />
          </span>
          <span className="audio-switch-state">{audio.backgroundPlay ? 'On' : 'Off'}</span>
        </button>
      </div>

      <div className="audio-bg-toggle-row">
        <div className="audio-bg-toggle-copy">
          <span className="audio-bg-toggle-label" id="dynamic-shine-label">
            Dynamic Card Shine
          </span>
          <span className="audio-bg-toggle-desc">
            Metallic border reflection on Rare &amp; Legendary full cards
          </span>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={borderShineEnabled}
          aria-labelledby="dynamic-shine-label"
          data-testid="toggle-dynamic-card-shine"
          className={`audio-switch-btn ${borderShineEnabled ? 'is-on' : 'is-off'}`}
          onClick={() => {
            playUiTabSelect();
            const next = !borderShineEnabled;
            if (next && isIosTiltPermissionNeeded()) {
              void requestTiltShinePermission();
            }
            setBorderShineEnabled(next);
          }}
        >
          <span className="audio-switch-track" aria-hidden="true">
            <span className="audio-switch-thumb" />
          </span>
          <span className="audio-switch-state">{borderShineEnabled ? 'On' : 'Off'}</span>
        </button>
      </div>
    </div>
  );
}

interface AudioSettingsModalProps {
  onClose: () => void;
}

export function AudioSettingsModal({ onClose }: AudioSettingsModalProps) {
  const handleClose = () => {
    playUiPopupLeave();
    onClose();
  };

  useEffect(() => {
    playUiPopupEnter();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="modal-backdrop audio-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Audio Settings"
      data-testid="audio-settings-modal"
      onClick={handleClose}
    >
      <div className="match-menu-box audio-only-box" onClick={(e) => e.stopPropagation()}>
        <div className="match-menu-head">
          <h2>Audio</h2>
        </div>

        <AudioSlidersBlock />

        <button
          type="button"
          className="match-menu-btn is-primary"
          data-testid="btn-audio-done"
          onClick={handleClose}
        >
          Close
        </button>
      </div>
    </div>
  );
}

interface MatchMenuModalProps {
  canConcede: boolean;
  showConcede?: boolean;
  matchActive: boolean;
  isSingleplayer?: boolean;
  isSingleplayerPaused?: boolean;
  isReplayMode?: boolean;
  replayMatchup?: string;
  leaveConfirmCopy?: string;
  onConcede: () => void;
  onSaveReplay?: () => void;
  onBackToGame?: () => void;
  onLeaveToMenu: () => void;
  onClose: () => void;
}

export function MatchMenuModal({
  canConcede,
  showConcede = true,
  matchActive,
  isSingleplayer = false,
  isSingleplayerPaused = false,
  isReplayMode = false,
  replayMatchup,
  leaveConfirmCopy,
  onConcede,
  onSaveReplay,
  onBackToGame,
  onLeaveToMenu,
  onClose,
}: MatchMenuModalProps) {
  const [confirmStep, setConfirmStep] = useState<'none' | 'concede' | 'leave'>('none');

  const handleClose = () => {
    playUiPopupLeave();
    onClose();
  };

  useEffect(() => {
    playUiPopupEnter();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (confirmStep !== 'none') {
          playUiTabSelect();
          setConfirmStep('none');
        } else {
          handleClose();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [confirmStep, onClose]);

  return (
    <div
      className="modal-backdrop audio-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
      data-testid="match-menu-modal"
      onClick={handleClose}
    >
      <div className="match-menu-box" onClick={(e) => e.stopPropagation()}>
        {isSingleplayerPaused && (
          <div className="settings-paused-banner" data-testid="game-paused-banner" role="status">
            Game paused
          </div>
        )}

        <div className="match-menu-head">
          <h2>
            {confirmStep === 'concede'
              ? 'Concede Match?'
              : confirmStep === 'leave'
                ? 'Leave to Menu?'
                : 'Settings'}
          </h2>
        </div>

        {confirmStep === 'none' ? (
          <>
            {isReplayMode && replayMatchup && (
              <div className="match-menu-matchup" data-testid="replay-settings-matchup">
                {replayMatchup}
              </div>
            )}

            <AudioSlidersBlock />

            {(isSingleplayer || isReplayMode) && (
              <div className="anim-speed-section">
                <AnimSpeedSliderRow />
              </div>
            )}

            <div className="match-menu-divider" aria-hidden="true" />

            {isReplayMode ? (
              <div className="match-menu-sprite-actions is-replay">
                {onSaveReplay && (
                  <SpriteActionButton
                    src="/btn-save.png"
                    label="Save Replay"
                    testId="btn-menu-replay-save"
                    className="match-menu-sprite-btn"
                    onClick={() => {
                      playUiTabSelect();
                      onSaveReplay();
                    }}
                  />
                )}

                <SpriteActionButton
                  src="/btn-menu.png"
                  label="Leave to Menu"
                  testId="btn-menu-leave"
                  className="match-menu-sprite-btn"
                  onClick={() => {
                    if (matchActive) {
                      playUiTabSelect();
                      setConfirmStep('leave');
                    } else {
                      playUiPopupLeave();
                      onLeaveToMenu();
                      onClose();
                    }
                  }}
                />

                {onBackToGame && (
                  <SpriteActionButton
                    src="/btn-checkmark-blue.png"
                    label="Back to Game"
                    testId="btn-menu-back-to-game"
                    className="match-menu-sprite-btn"
                    onClick={() => {
                      playUiPopupLeave();
                      onBackToGame();
                      onClose();
                    }}
                  />
                )}

                <SpriteActionButton
                  src="/btn-resume.png"
                  label="Resume"
                  testId="btn-menu-resume"
                  className="match-menu-sprite-btn"
                  onClick={handleClose}
                />
              </div>
            ) : (
              <div className="match-menu-sprite-actions">
                {showConcede && (
                  <SpriteActionButton
                    src="/btn-concede.png"
                    label="Concede Match"
                    testId="btn-menu-concede"
                    className="match-menu-sprite-btn"
                    disabled={!canConcede}
                    onClick={() => {
                      playUiTabSelect();
                      setConfirmStep('concede');
                    }}
                  />
                )}

                <SpriteActionButton
                  src="/btn-menu.png"
                  label="Leave to Menu"
                  testId="btn-menu-leave"
                  className="match-menu-sprite-btn"
                  onClick={() => {
                    if (matchActive) {
                      playUiTabSelect();
                      setConfirmStep('leave');
                    } else {
                      playUiPopupLeave();
                      onLeaveToMenu();
                      onClose();
                    }
                  }}
                />

                <SpriteActionButton
                  src="/btn-resume.png"
                  label="Resume"
                  testId="btn-menu-resume"
                  className="match-menu-sprite-btn"
                  onClick={handleClose}
                />
              </div>
            )}
          </>
        ) : confirmStep === 'concede' ? (
          <div className="match-menu-confirm">
            <p className="match-menu-confirm-copy">
              Your opponent will win this match immediately.
            </p>
            <div className="match-menu-actions">
              <button
                type="button"
                className="match-menu-btn is-danger"
                data-testid="btn-confirm-concede"
                onClick={() => {
                  playUiPopupLeave();
                  onConcede();
                  onClose();
                }}
              >
                Yes, Concede
              </button>
              <button
                type="button"
                className="match-menu-btn is-secondary"
                onClick={() => {
                  playUiTabSelect();
                  setConfirmStep('none');
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div className="match-menu-confirm">
            <p className="match-menu-confirm-copy">
              {leaveConfirmCopy || 'Your seat is saved so you can rejoin anytime from the Main Menu.'}
            </p>
            <div className="match-menu-actions">
              <button
                type="button"
                className="match-menu-btn is-danger"
                data-testid="btn-confirm-leave"
                onClick={() => {
                  playUiPopupLeave();
                  onLeaveToMenu();
                  onClose();
                }}
              >
                Leave to Menu
              </button>
              <button
                type="button"
                className="match-menu-btn is-secondary"
                onClick={() => {
                  playUiTabSelect();
                  setConfirmStep('none');
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
