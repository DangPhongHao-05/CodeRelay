import {
  Component,
  ElementRef,
  OnDestroy,
  computed,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import {
  ConnectionState,
  Participant,
  RemoteParticipant,
  RemoteTrack,
  RemoteTrackPublication,
  Room,
  RoomEvent,
  Track,
  TrackPublication,
} from 'livekit-client';
import { extractErrorMessage } from '../../../../core/services/http-error';
import { IconComponent } from '../../../../shared/components/icon/icon.component';
import { RoomApiService } from '../../services/room-api.service';

interface ParticipantTile {
  identity: string;
  name: string;
  isLocal: boolean;
  isCameraEnabled: boolean;
  isMicrophoneEnabled: boolean;
  isScreenSharing: boolean;
  isSpeaking: boolean;
  hasVideoTrack: boolean;
}

const PAGE_SIZE = 6;

@Component({
  selector: 'app-livekit-video-call',
  standalone: true,
  imports: [IconComponent],
  template: `
    <div class="lg-ui-card lk-card">
      <div class="lk-header">
        <div class="lk-header__info">
          <h2 class="lk-title">
            <app-icon name="video" [size]="18" />
            <span>Cuộc gọi video đội</span>
            @if (teamName()) {
              <span class="lg-badge">{{ teamName() }}</span>
            }
            @if (isConnected()) {
              <span class="lg-badge" data-dot="false">{{ tiles().length }} người</span>
            }
          </h2>
          <p class="lk-subtitle">
            @if (isConnected()) {
              Đã kết nối kênh video đội {{ teamName() }}
            } @else {
              Kết nối video, âm thanh và chia sẻ màn hình trực tiếp với đồng đội.
            }
          </p>
        </div>

        <span class="lg-badge" [attr.data-tone]="statusTone()">
          {{ statusLabel() }}
        </span>
      </div>

      @if (errorMessage()) {
        <div class="lk-alert lk-alert--danger" role="alert">
          <app-icon name="error" [size]="16" />
          <span>{{ errorMessage() }}</span>
        </div>
      }

      @if (warningMessage()) {
        <div class="lk-alert lk-alert--info" role="status">
          <app-icon name="info" [size]="16" />
          <span>{{ warningMessage() }}</span>
        </div>
      }

      @if (!isConnected() && !isConnecting()) {
        <div class="lk-empty">
          <div class="lk-empty__icon">
            <app-icon name="video" [size]="28" />
          </div>
          <h3>Sẵn sàng trao đổi cùng đồng đội?</h3>
          <p>
            Nhấn nút bên dưới để tham gia phòng gọi video LiveKit dành riêng cho đội của bạn.
          </p>
          <button
            type="button"
            class="lg-btn lg-btn-accent lg-btn-ui"
            (click)="openJoinModal()"
            [disabled]="!roomCode()"
          >
            <app-icon name="video" [size]="16" />
            <span>Tham gia cuộc gọi video</span>
          </button>
        </div>
      } @else {
        <div class="lk-stage">
          @if (isConnecting()) {
            <div class="lk-connecting">
              <span class="lg-spinner lg-spinner--lg" aria-hidden="true"></span>
              <p>Đang kết nối tới LiveKit…</p>
            </div>
          }

          @if (spotlightTile(); as spot) {
            <div class="lk-spotlight-layout">
              <div
                class="lk-tile lk-tile--spotlight"
                [class.lk-tile--speaking]="spot.isSpeaking"
                (click)="togglePin(spot.identity)"
                [title]="pinnedIdentity() === spot.identity ? 'Bỏ ghim' : 'Ghim video'"
              >
                <div class="lk-tile__media" [attr.data-identity]="spot.identity">
                  @if (!spot.hasVideoTrack) {
                    <div class="lk-tile__placeholder">
                      <span class="lg-avatar lg-avatar--lg lk-avatar">
                        {{ initials(spot.name) }}
                      </span>
                    </div>
                  }
                </div>

                <div class="lk-tile__overlay">
                  <span class="lk-tile__name truncate">
                    {{ spot.name }}{{ spot.isLocal ? ' (Bạn)' : '' }}
                  </span>
                  <div class="lk-tile__indicators">
                    <button
                      type="button"
                      class="lk-pill lk-pill--btn"
                      [class.lk-pill--pinned]="pinnedIdentity() === spot.identity"
                      (click)="$event.stopPropagation(); togglePin(spot.identity)"
                      [title]="pinnedIdentity() === spot.identity ? 'Bỏ phóng to' : 'Phóng to'"
                    >
                      <app-icon name="maximize" [size]="12" />
                    </button>
                    @if (spot.isScreenSharing) {
                      <span class="lk-pill" title="Đang chia sẻ màn hình">
                        <app-icon name="screen_share" [size]="13" />
                      </span>
                    }
                    <span
                      class="lk-pill"
                      [class.lk-pill--muted]="!spot.isMicrophoneEnabled"
                      [title]="spot.isMicrophoneEnabled ? 'Mic đang bật' : 'Mic đang tắt'"
                    >
                      <app-icon [name]="spot.isMicrophoneEnabled ? 'mic' : 'mic_off'" [size]="13" />
                    </span>
                  </div>
                </div>
              </div>

              @if (filmstripTiles().length > 0) {
                <div class="lk-filmstrip">
                  @for (tile of filmstripTiles(); track tile.identity) {
                    <div
                      class="lk-tile lk-tile--strip"
                      [class.lk-tile--speaking]="tile.isSpeaking"
                      (click)="togglePin(tile.identity)"
                      title="Nhấn để ghim lên màn hình chính"
                    >
                      <div class="lk-tile__media" [attr.data-identity]="tile.identity">
                        @if (!tile.hasVideoTrack) {
                          <div class="lk-tile__placeholder">
                            <span class="lg-avatar lk-avatar--sm">
                              {{ initials(tile.name) }}
                            </span>
                          </div>
                        }
                      </div>

                      <div class="lk-tile__overlay">
                        <span class="lk-tile__name truncate">
                          {{ tile.name }}{{ tile.isLocal ? ' (Bạn)' : '' }}
                        </span>
                        <div class="lk-tile__indicators">
                          <span
                            class="lk-pill"
                            [class.lk-pill--muted]="!tile.isMicrophoneEnabled"
                            [title]="tile.isMicrophoneEnabled ? 'Mic đang bật' : 'Mic đang tắt'"
                          >
                            <app-icon [name]="tile.isMicrophoneEnabled ? 'mic' : 'mic_off'" [size]="12" />
                          </span>
                        </div>
                      </div>
                    </div>
                  }
                </div>
              }
            </div>
          } @else {
            <div
              class="lk-grid"
              [class.lk-grid--1]="pagedTiles().length <= 1"
              [class.lk-grid--2]="pagedTiles().length === 2"
              [class.lk-grid--4]="pagedTiles().length === 3 || pagedTiles().length === 4"
              [class.lk-grid--6]="pagedTiles().length >= 5"
            >
              @for (tile of pagedTiles(); track tile.identity) {
                <div
                  class="lk-tile"
                  [class.lk-tile--speaking]="tile.isSpeaking"
                  (click)="togglePin(tile.identity)"
                  title="Nhấn để ghim video"
                >
                  <div class="lk-tile__media" [attr.data-identity]="tile.identity">
                    @if (!tile.hasVideoTrack) {
                      <div class="lk-tile__placeholder">
                        <span class="lg-avatar lg-avatar--lg lk-avatar">
                          {{ initials(tile.name) }}
                        </span>
                      </div>
                    }
                  </div>

                  <div class="lk-tile__overlay">
                    <span class="lk-tile__name truncate">
                      {{ tile.name }}{{ tile.isLocal ? ' (Bạn)' : '' }}
                    </span>
                    <div class="lk-tile__indicators">
                      <button
                        type="button"
                        class="lk-pill lk-pill--btn"
                        (click)="$event.stopPropagation(); togglePin(tile.identity)"
                        title="Phóng to video"
                      >
                        <app-icon name="maximize" [size]="12" />
                      </button>
                      @if (tile.isScreenSharing) {
                        <span class="lk-pill" title="Đang chia sẻ màn hình">
                          <app-icon name="screen_share" [size]="13" />
                        </span>
                      }
                      <span
                        class="lk-pill"
                        [class.lk-pill--muted]="!tile.isMicrophoneEnabled"
                        [title]="tile.isMicrophoneEnabled ? 'Mic đang bật' : 'Mic đang tắt'"
                      >
                        <app-icon [name]="tile.isMicrophoneEnabled ? 'mic' : 'mic_off'" [size]="13" />
                      </span>
                    </div>
                  </div>
                </div>
              }
            </div>

            @if (totalPages() > 1) {
              <div class="lk-pagination" aria-label="Phân trang người tham gia">
                <button
                  type="button"
                  class="lg-btn lg-btn-secondary lg-btn-ui lk-page-btn"
                  [disabled]="currentPage() === 0"
                  (click)="goToPage(currentPage() - 1)"
                  title="Trang trước"
                  aria-label="Trang trước"
                >
                  <app-icon name="chevron_left" [size]="15" />
                </button>
                <span class="lk-page-info">
                  {{ currentPage() + 1 }} / {{ totalPages() }}
                </span>
                <button
                  type="button"
                  class="lg-btn lg-btn-secondary lg-btn-ui lk-page-btn"
                  [disabled]="currentPage() >= totalPages() - 1"
                  (click)="goToPage(currentPage() + 1)"
                  title="Trang sau"
                  aria-label="Trang sau"
                >
                  <app-icon name="chevron_right" [size]="15" />
                </button>
              </div>
            }
          }

          <div #audioContainer class="lk-audio-container" aria-hidden="true"></div>

          <div class="lk-controls" role="toolbar" aria-label="Điều khiển cuộc gọi video">
            <button
              type="button"
              class="lg-btn lg-btn-ui lk-ctrl-btn"
              [class.lk-ctrl-btn--off]="!micEnabled()"
              (click)="toggleMic()"
              [disabled]="!isConnected()"
              [attr.aria-label]="micEnabled() ? 'Tắt micro' : 'Bật micro'"
              [attr.title]="micEnabled() ? 'Tắt micro' : 'Bật micro'"
            >
              <app-icon [name]="micEnabled() ? 'mic' : 'mic_off'" [size]="18" />
            </button>

            <button
              type="button"
              class="lg-btn lg-btn-ui lk-ctrl-btn"
              [class.lk-ctrl-btn--off]="!cameraEnabled()"
              (click)="toggleCamera()"
              [disabled]="!isConnected()"
              [attr.aria-label]="cameraEnabled() ? 'Tắt camera' : 'Bật camera'"
              [attr.title]="cameraEnabled() ? 'Tắt camera' : 'Bật camera'"
            >
              <app-icon [name]="cameraEnabled() ? 'video' : 'video_off'" [size]="18" />
            </button>

            <button
              type="button"
              class="lg-btn lg-btn-ui lk-ctrl-btn"
              [class.lk-ctrl-btn--active]="screenShareEnabled()"
              (click)="toggleScreenShare()"
              [disabled]="!isConnected()"
              [attr.aria-label]="screenShareEnabled() ? 'Dừng chia sẻ màn hình' : 'Chia sẻ màn hình'"
              [attr.title]="screenShareEnabled() ? 'Dừng chia sẻ màn hình' : 'Chia sẻ màn hình'"
            >
              <app-icon name="screen_share" [size]="18" />
            </button>

            <button
              type="button"
              class="lg-btn lg-btn-ui lk-ctrl-btn lk-ctrl-btn--danger"
              (click)="leaveCall()"
              aria-label="Rời cuộc gọi"
              title="Rời cuộc gọi"
            >
              <app-icon name="phone_off" [size]="18" />
            </button>
          </div>
        </div>
      }

      @if (showJoinModal()) {
        <div
          class="lk-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="lk-join-modal-title"
          (click)="closeJoinModalIfBackdrop($event)"
        >
          <div class="lg-ui-card lk-modal-card">
            <div class="lk-modal-header">
              <h3 id="lk-join-modal-title">Cài đặt trước khi tham gia cuộc gọi</h3>
              <button
                type="button"
                class="lk-modal-close"
                aria-label="Đóng"
                (click)="showJoinModal.set(false)"
              >
                <app-icon name="close" [size]="18" />
              </button>
            </div>

            <p class="lk-modal-desc">
              Bạn có muốn bật micro và camera khi tham gia cuộc gọi của đội không?
            </p>

            <div class="lk-device-options">
              <button
                type="button"
                class="lk-device-card"
                [class.lk-device-card--on]="joinWithMic()"
                (click)="joinWithMic.set(!joinWithMic())"
                [attr.aria-pressed]="joinWithMic()"
              >
                <span class="lk-device-icon">
                  <app-icon [name]="joinWithMic() ? 'mic' : 'mic_off'" [size]="20" />
                </span>
                <span class="lk-device-text">
                  <strong>Micro</strong>
                  <span>{{ joinWithMic() ? 'Đang bật' : 'Đang tắt' }}</span>
                </span>
              </button>

              <button
                type="button"
                class="lk-device-card"
                [class.lk-device-card--on]="joinWithCamera()"
                (click)="joinWithCamera.set(!joinWithCamera())"
                [attr.aria-pressed]="joinWithCamera()"
              >
                <span class="lk-device-icon">
                  <app-icon [name]="joinWithCamera() ? 'video' : 'video_off'" [size]="20" />
                </span>
                <span class="lk-device-text">
                  <strong>Camera</strong>
                  <span>{{ joinWithCamera() ? 'Đang bật' : 'Đang tắt' }}</span>
                </span>
              </button>
            </div>

            <div class="lk-modal-actions">
              <button
                type="button"
                class="lg-btn lg-btn-secondary lg-btn-ui"
                (click)="showJoinModal.set(false)"
              >
                Hủy
              </button>
              <button
                type="button"
                class="lg-btn lg-btn-accent lg-btn-ui"
                (click)="confirmJoinCall()"
              >
                <app-icon name="video" [size]="16" />
                <span>Tham gia cuộc gọi</span>
              </button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: `
    .lk-card { display: flex; flex-direction: column; gap: 0.875rem; padding: 1rem 1.25rem; min-width: 0; box-sizing: border-box; }
    .lk-header { display: flex; align-items: flex-start; justify-content: space-between; gap: 0.75rem; flex-wrap: wrap; }
    .lk-header__info { display: flex; flex-direction: column; gap: 0.2rem; min-width: 0; }
    .lk-title { display: inline-flex; align-items: center; gap: 0.45rem; font-size: 1rem; font-weight: 600; margin: 0; color: rgb(var(--lg-ink)); flex-wrap: wrap; }
    .lk-subtitle { margin: 0; font-size: 0.8rem; color: rgb(var(--lg-ink-3)); word-break: break-all; }
    .lk-alert { display: flex; align-items: center; gap: 0.5rem; padding: 0.6rem 0.85rem; border-radius: 0.5rem; font-size: 0.8125rem; border: 1px solid var(--lg-hairline-strong); }
    .lk-alert--danger { color: rgb(var(--lg-danger-text)); background: rgb(var(--lg-danger) / 0.08); border-color: rgb(var(--lg-danger) / 0.25); }
    .lk-alert--info { color: rgb(var(--lg-info-text)); background: rgb(var(--lg-info) / 0.08); border-color: rgb(var(--lg-info) / 0.22); }
    .lk-empty { display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 2.75rem 1.5rem; border-radius: 0.75rem; border: 1px dashed var(--lg-hairline-strong); background: rgb(var(--lg-surface-2)); gap: 0.7rem; }
    .lk-empty__icon { width: 3.25rem; height: 3.25rem; border-radius: 9999px; display: grid; place-items: center; background: rgb(var(--lg-accent) / 0.12); color: rgb(var(--lg-accent-strong)); }
    .lk-empty h3 { margin: 0; font-size: 1rem; font-weight: 600; color: rgb(var(--lg-ink)); }
    .lk-empty p { margin: 0 0 0.35rem; max-width: 28rem; font-size: 0.875rem; color: rgb(var(--lg-ink-2)); }
    .lk-stage { position: relative; display: flex; flex-direction: column; gap: 0.75rem; min-width: 0; box-sizing: border-box; }
    .lk-connecting { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 0.65rem; padding: 2rem 1rem; color: rgb(var(--lg-ink-2)); font-size: 0.875rem; }
    .lk-spotlight-layout { display: flex; flex-direction: column; gap: 0.65rem; }
    .lk-tile--spotlight { aspect-ratio: 16 / 9; max-height: 460px; width: 100%; }
    .lk-filmstrip { display: flex; gap: 0.6rem; overflow-x: auto; padding-bottom: 0.25rem; }
    .lk-tile--strip { flex: 0 0 180px; height: 105px; min-height: 105px; }
    .lk-grid { display: grid; gap: 0.65rem; min-width: 0; width: 100%; box-sizing: border-box; grid-template-columns: repeat(auto-fit, minmax(0, 1fr)); }
    .lk-grid--1 { grid-template-columns: minmax(0, 1fr); }
    .lk-grid--2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .lk-grid--4 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .lk-grid--6 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    @media (min-width: 900px) { .lk-grid--6 { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
    @media (max-width: 600px) { .lk-grid--2, .lk-grid--4, .lk-grid--6 { grid-template-columns: minmax(0, 1fr); } }
    .lk-tile { position: relative; width: 100%; max-width: 100%; min-width: 0; box-sizing: border-box; aspect-ratio: 16 / 9; border-radius: 0.75rem; overflow: hidden; background: rgb(var(--lg-surface-3)); border: 2px solid transparent; transition: border-color 150ms ease; cursor: pointer; }
    .lk-tile--speaking { border-color: rgb(var(--lg-success)); }
    .lk-tile__media { width: 100%; height: 100%; position: relative; }
    :host ::ng-deep .lk-tile__media video { width: 100%; height: 100%; object-fit: cover; display: block; background: #09090b; }
    :host ::ng-deep .lk-tile__media video.lk-video-local { transform: scaleX(-1); }
    :host ::ng-deep .lk-tile__media video.lk-video-screen { object-fit: contain; transform: none; }
    .lk-tile__placeholder { position: absolute; inset: 0; display: grid; place-items: center; background: rgb(var(--lg-surface-2)); }
    .lk-avatar { width: 3.25rem; height: 3.25rem; font-size: 1.2rem; }
    .lk-avatar--sm { width: 2.25rem; height: 2.25rem; font-size: 0.9rem; }
    .lk-tile__overlay { position: absolute; left: 0.45rem; right: 0.45rem; bottom: 0.45rem; display: flex; align-items: center; justify-content: space-between; gap: 0.4rem; pointer-events: none; }
    .lk-tile__name { padding: 0.2rem 0.45rem; border-radius: 0.35rem; font-size: 0.72rem; font-weight: 500; color: #fff; background: rgb(9 9 11 / 0.65); backdrop-filter: blur(4px); }
    .lk-tile__indicators { display: inline-flex; align-items: center; gap: 0.25rem; }
    .lk-pill { display: inline-flex; align-items: center; justify-content: center; width: 1.45rem; height: 1.45rem; border-radius: 9999px; background: rgb(9 9 11 / 0.65); color: #fff; backdrop-filter: blur(4px); border: none; padding: 0; }
    .lk-pill--btn { pointer-events: auto; cursor: pointer; }
    .lk-pill--btn:hover { background: rgb(9 9 11 / 0.85); }
    .lk-pill--pinned { background: rgb(var(--lg-accent)); }
    .lk-pill--muted { background: rgb(var(--lg-danger) / 0.88); }
    .lk-pagination { display: flex; align-items: center; justify-content: center; gap: 0.75rem; }
    .lk-page-btn { padding: 0.35rem; width: 2rem; height: 2rem; justify-content: center; }
    .lk-page-info { font-size: 0.8rem; color: rgb(var(--lg-ink-2)); }
    .lk-audio-container { display: none; }
    .lk-controls { display: flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: 0.65rem; padding: 0.65rem; border-radius: 0.75rem; background: rgb(var(--lg-surface-2)); border: 1px solid var(--lg-hairline); }
    .lk-ctrl-btn { display: inline-flex; align-items: center; justify-content: center; width: 2.75rem; height: 2.75rem; padding: 0; border-radius: 9999px; background: rgb(var(--lg-surface)); color: rgb(var(--lg-ink)); border: 1px solid var(--lg-hairline-strong); }
    .lk-ctrl-btn--off { background: rgb(var(--lg-surface-3)); color: rgb(var(--lg-ink-2)); }
    .lk-ctrl-btn--active { background: rgb(var(--lg-accent) / 0.14); border-color: rgb(var(--lg-accent) / 0.45); color: rgb(var(--lg-accent-strong)); }
    .lk-ctrl-btn--danger { width: auto; padding: 0 1.25rem; background: rgb(var(--lg-danger)); border-color: rgb(var(--lg-danger)); color: #fff; }
    .lk-ctrl-btn--danger:hover:not(:disabled) { filter: brightness(0.94); }
    .lk-modal-backdrop { position: fixed; inset: 0; z-index: 70; display: flex; align-items: center; justify-content: center; padding: 1rem; background: rgb(0 0 0 / 0.55); backdrop-filter: blur(2px); }
    .lk-modal-card { width: 100%; max-width: 440px; padding: 1.25rem 1.5rem; display: flex; flex-direction: column; gap: 0.9rem; box-shadow: 0 20px 50px rgb(0 0 0 / 0.35); }
    .lk-modal-header { display: flex; align-items: flex-start; justify-content: space-between; gap: 0.75rem; }
    .lk-modal-header h3 { margin: 0; font-size: 1.05rem; font-weight: 600; color: rgb(var(--lg-ink)); }
    .lk-modal-close { display: inline-flex; align-items: center; justify-content: center; width: 2rem; height: 2rem; border-radius: 0.45rem; border: none; background: transparent; color: rgb(var(--lg-ink-2)); cursor: pointer; }
    .lk-modal-close:hover { background: rgb(var(--lg-surface-2)); color: rgb(var(--lg-ink)); }
    .lk-modal-desc { margin: 0; font-size: 0.875rem; color: rgb(var(--lg-ink-2)); }
    .lk-device-options { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.65rem; }
    .lk-device-card { display: flex; align-items: center; gap: 0.65rem; padding: 0.8rem 0.9rem; border-radius: 0.65rem; border: 1px solid var(--lg-hairline-strong); background: rgb(var(--lg-surface-2)); color: rgb(var(--lg-ink-2)); cursor: pointer; text-align: left; }
    .lk-device-card--on { border-color: rgb(var(--lg-accent)); background: rgb(var(--lg-accent) / 0.1); color: rgb(var(--lg-ink)); }
    .lk-device-icon { display: inline-flex; align-items: center; justify-content: center; width: 2.25rem; height: 2.25rem; border-radius: 9999px; background: rgb(var(--lg-surface-3)); color: inherit; flex-shrink: 0; }
    .lk-device-card--on .lk-device-icon { background: rgb(var(--lg-accent)); color: #fff; }
    .lk-device-text { display: flex; flex-direction: column; gap: 0.1rem; font-size: 0.8rem; }
    .lk-modal-actions { display: flex; align-items: center; justify-content: flex-end; gap: 0.5rem; margin-top: 0.25rem; }
  `,
})
export class LiveKitVideoCallComponent implements OnDestroy {
  private readonly roomApi = inject(RoomApiService);
  private readonly hostEl = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly audioContainer = viewChild<ElementRef<HTMLElement>>('audioContainer');

  readonly roomCode = input.required<string>();
  readonly teamName = input<string>('');
  readonly teamId = input<number | null>(null);

  private room: Room | null = null;
  private lastTeamId: number | null = null;
  private lastRoomCode: string | null = null;
  private connectEpoch = 0;
  private readonly attachedVideoEls = new Map<string, HTMLMediaElement>();
  private readonly attachedAudioEls = new Map<string, HTMLMediaElement>();

  readonly connectionState = signal<ConnectionState>(ConnectionState.Disconnected);
  readonly isConnecting = signal(false);
  readonly isConnected = computed(() => this.connectionState() === ConnectionState.Connected);
  readonly livekitRoomName = signal<string>('');
  readonly errorMessage = signal<string | null>(null);
  readonly warningMessage = signal<string | null>(null);

  readonly micEnabled = signal(false);
  readonly cameraEnabled = signal(false);
  readonly screenShareEnabled = signal(false);
  readonly showJoinModal = signal(false);
  readonly joinWithMic = signal(true);
  readonly joinWithCamera = signal(true);
  readonly tiles = signal<ParticipantTile[]>([]);
  readonly pinnedIdentity = signal<string | null>(null);
  readonly currentPage = signal(0);

  readonly spotlightTile = computed<ParticipantTile | null>(() => {
    const list = this.tiles();
    const pinned = this.pinnedIdentity();
    if (pinned) {
      const found = list.find((t) => t.identity === pinned);
      if (found) return found;
    }
    return list.find((t) => t.isScreenSharing) ?? null;
  });

  readonly filmstripTiles = computed<ParticipantTile[]>(() => {
    const spot = this.spotlightTile();
    if (!spot) return [];
    return this.tiles().filter((t) => t.identity !== spot.identity);
  });

  readonly totalPages = computed(() => {
    return Math.max(1, Math.ceil(this.tiles().length / PAGE_SIZE));
  });

  readonly pagedTiles = computed<ParticipantTile[]>(() => {
    const safePage = Math.min(this.currentPage(), this.totalPages() - 1);
    const start = safePage * PAGE_SIZE;
    return this.tiles().slice(start, start + PAGE_SIZE);
  });

  readonly statusTone = computed(() => {
    switch (this.connectionState()) {
      case ConnectionState.Connected:
        return 'success';
      case ConnectionState.Connecting:
      case ConnectionState.Reconnecting:
        return 'warning';
      default:
        return 'neutral';
    }
  });

  readonly statusLabel = computed(() => {
    switch (this.connectionState()) {
      case ConnectionState.Connected:
        return 'Đã kết nối';
      case ConnectionState.Connecting:
        return 'Đang kết nối…';
      case ConnectionState.Reconnecting:
        return 'Đang kết nối lại…';
      default:
        return 'Chưa tham gia';
    }
  });

  constructor() {
    effect(() => {
      const nextTeamId = this.teamId();
      const nextRoomCode = this.roomCode();

      if (this.lastRoomCode === null && this.lastTeamId === null) {
        this.lastRoomCode = nextRoomCode;
        this.lastTeamId = nextTeamId;
        return;
      }

      if (this.lastTeamId !== nextTeamId || this.lastRoomCode !== nextRoomCode) {
        this.lastTeamId = nextTeamId;
        this.lastRoomCode = nextRoomCode;
        const shouldReconnect = this.isConnected() || this.isConnecting();
        void this.handleTeamChanged(shouldReconnect && nextTeamId != null);
      }
    });
  }

  initials(name: string): string {
    const trimmed = name.trim();
    return trimmed ? trimmed.charAt(0).toUpperCase() : '?';
  }

  togglePin(identity: string): void {
    this.pinnedIdentity.set(this.pinnedIdentity() === identity ? null : identity);
    setTimeout(() => this.syncAllMediaElements(), 30);
  }

  goToPage(page: number): void {
    const clamped = Math.max(0, Math.min(page, this.totalPages() - 1));
    this.currentPage.set(clamped);
    setTimeout(() => this.syncAllMediaElements(), 30);
  }

  openJoinModal(): void {
    this.showJoinModal.set(true);
  }

  closeJoinModalIfBackdrop(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.showJoinModal.set(false);
    }
  }

  async confirmJoinCall(): Promise<void> {
    this.showJoinModal.set(false);
    await this.joinCall({
      mic: this.joinWithMic(),
      camera: this.joinWithCamera(),
    });
  }

  private async handleTeamChanged(shouldReconnect: boolean): Promise<void> {
    const prevMic = this.micEnabled();
    const prevCam = this.cameraEnabled();
    this.connectEpoch++;
    await this.cleanupRoom();
    this.errorMessage.set(null);
    this.warningMessage.set(null);
    if (shouldReconnect && this.roomCode() && this.teamId() != null) {
      await this.joinCall({ mic: prevMic, camera: prevCam });
    }
  }

  async joinCall(options?: { mic: boolean; camera: boolean }): Promise<void> {
    if (this.isConnecting() || this.isConnected()) return;

    const enableMic = options?.mic ?? true;
    const enableCamera = options?.camera ?? true;
    const epoch = ++this.connectEpoch;
    this.errorMessage.set(null);
    this.warningMessage.set(null);
    this.isConnecting.set(true);

    try {
      const response = await this.roomApi.getLiveKitToken(this.roomCode(), this.teamId());
      if (epoch !== this.connectEpoch) {
        return;
      }

      const tokenData = response.data;
      if (!tokenData?.token || !tokenData?.ws_url) {
        throw new Error('Không nhận được token LiveKit hợp lệ từ máy chủ.');
      }

      this.livekitRoomName.set(tokenData.livekit_room_name);

      const room = new Room({
        adaptiveStream: true,
        dynacast: true,
      });
      this.room = room;
      this.bindRoomEvents(room);

      await room.connect(tokenData.ws_url, tokenData.token);
      if (epoch !== this.connectEpoch) {
        room.removeAllListeners();
        try {
          await room.disconnect();
        } catch {
          // Ignore disconnect errors on stale connect
        }
        return;
      }

      this.connectionState.set(room.state);
      this.refreshTiles();

      if (enableMic) {
        try {
          await room.localParticipant.setMicrophoneEnabled(true);
          if (epoch !== this.connectEpoch) return;
          this.micEnabled.set(true);
        } catch {
          if (epoch !== this.connectEpoch) return;
          this.micEnabled.set(false);
          this.warningMessage.set(
            'Không thể bật micro (kiểm tra quyền trình duyệt). Bạn vẫn có thể xem và nghe người khác.'
          );
        }
      } else {
        this.micEnabled.set(false);
      }

      if (enableCamera) {
        try {
          await room.localParticipant.setCameraEnabled(true);
          if (epoch !== this.connectEpoch) return;
          this.cameraEnabled.set(true);
        } catch {
          if (epoch !== this.connectEpoch) return;
          this.cameraEnabled.set(false);
          const existingWarn = this.warningMessage();
          this.warningMessage.set(
            existingWarn
              ? 'Không thể bật micro/camera (kiểm tra quyền hoặc thiết bị). Bạn đang ở chế độ chỉ xem.'
              : 'Không thể bật camera (kiểm tra quyền trình duyệt). Bạn vẫn có thể trò chuyện bằng giọng nói.'
          );
        }
      } else {
        this.cameraEnabled.set(false);
      }

      this.refreshTiles();
      queueMicrotask(() => this.syncAllMediaElements());
      setTimeout(() => this.syncAllMediaElements(), 50);
    } catch (error) {
      if (epoch !== this.connectEpoch) return;
      await this.cleanupRoom();
      this.errorMessage.set(
        extractErrorMessage(
          error,
          'Không thể kết nối tới phòng gọi video LiveKit. Kiểm tra LIVEKIT_URL, API Key/Secret và trạng thái server LiveKit.'
        )
      );
    } finally {
      if (epoch === this.connectEpoch) {
        this.isConnecting.set(false);
      }
    }
  }

  async leaveCall(): Promise<void> {
    this.connectEpoch++;
    await this.cleanupRoom();
    this.errorMessage.set(null);
    this.warningMessage.set(null);
  }

  async toggleMic(): Promise<void> {
    if (!this.room) return;
    try {
      const next = !this.micEnabled();
      await this.room.localParticipant.setMicrophoneEnabled(next);
      this.micEnabled.set(next);
      this.refreshTiles();
    } catch (error) {
      this.errorMessage.set(extractErrorMessage(error, 'Không thể thay đổi trạng thái micro.'));
    }
  }

  async toggleCamera(): Promise<void> {
    if (!this.room) return;
    try {
      const next = !this.cameraEnabled();
      await this.room.localParticipant.setCameraEnabled(next);
      this.cameraEnabled.set(next);
      this.refreshTiles();
      setTimeout(() => this.syncAllMediaElements(), 50);
    } catch (error) {
      this.errorMessage.set(extractErrorMessage(error, 'Không thể thay đổi trạng thái camera.'));
    }
  }

  async toggleScreenShare(): Promise<void> {
    if (!this.room) return;
    try {
      const next = !this.screenShareEnabled();
      await this.room.localParticipant.setScreenShareEnabled(next);
      this.screenShareEnabled.set(next);
      this.refreshTiles();
      setTimeout(() => this.syncAllMediaElements(), 50);
    } catch (error) {
      this.errorMessage.set(
        extractErrorMessage(error, 'Không thể bật/tắt chia sẻ màn hình.')
      );
    }
  }

  ngOnDestroy(): void {
    this.connectEpoch++;
    void this.cleanupRoom();
  }

  private bindRoomEvents(room: Room): void {
    room.on(RoomEvent.ConnectionStateChanged, (state: ConnectionState) => {
      this.connectionState.set(state);
      if (state === ConnectionState.Disconnected) {
        this.clearAttachedMedia();
        this.tiles.set([]);
      }
    });

    room.on(RoomEvent.ParticipantConnected, () => {
      this.refreshTiles();
      setTimeout(() => this.syncAllMediaElements(), 50);
    });

    room.on(RoomEvent.ParticipantDisconnected, (participant: RemoteParticipant) => {
      this.detachParticipantMedia(participant.identity);
      if (this.pinnedIdentity() === participant.identity) {
        this.pinnedIdentity.set(null);
      }
      this.refreshTiles();
      setTimeout(() => this.syncAllMediaElements(), 30);
    });

    room.on(
      RoomEvent.TrackSubscribed,
      (track: RemoteTrack, pub: RemoteTrackPublication, participant: RemoteParticipant) => {
        if (track.kind === Track.Kind.Audio) {
          this.attachRemoteAudio(participant.identity, pub, track);
        }
        this.refreshTiles();
        setTimeout(() => this.syncAllMediaElements(), 50);
      }
    );

    room.on(
      RoomEvent.TrackUnsubscribed,
      (track: RemoteTrack, pub: RemoteTrackPublication, participant: RemoteParticipant) => {
        const key = `${participant.identity}:${pub.trackSid}`;
        if (track.kind === Track.Kind.Audio) {
          this.detachAndRemove(this.attachedAudioEls, key, track);
        } else {
          this.detachAndRemove(this.attachedVideoEls, key, track);
        }
        this.refreshTiles();
        setTimeout(() => this.syncAllMediaElements(), 50);
      }
    );

    room.on(RoomEvent.LocalTrackPublished, () => {
      this.syncLocalFlags();
      this.refreshTiles();
      setTimeout(() => this.syncAllMediaElements(), 50);
    });

    room.on(RoomEvent.LocalTrackUnpublished, () => {
      this.syncLocalFlags();
      this.refreshTiles();
      setTimeout(() => this.syncAllMediaElements(), 50);
    });

    room.on(RoomEvent.TrackMuted, () => {
      this.syncLocalFlags();
      this.refreshTiles();
      setTimeout(() => this.syncAllMediaElements(), 50);
    });

    room.on(RoomEvent.TrackUnmuted, () => {
      this.syncLocalFlags();
      this.refreshTiles();
      setTimeout(() => this.syncAllMediaElements(), 50);
    });

    room.on(RoomEvent.ActiveSpeakersChanged, () => {
      this.refreshTiles();
    });
  }

  private syncLocalFlags(): void {
    const local = this.room?.localParticipant;
    if (!local) return;
    this.micEnabled.set(local.isMicrophoneEnabled);
    this.cameraEnabled.set(local.isCameraEnabled);
    this.screenShareEnabled.set(local.isScreenShareEnabled);
  }

  private refreshTiles(): void {
    const room = this.room;
    if (!room) {
      this.tiles.set([]);
      this.currentPage.set(0);
      return;
    }

    const participants: Participant[] = [
      room.localParticipant,
      ...Array.from(room.remoteParticipants.values()),
    ];

    const list: ParticipantTile[] = participants.map((p) => {
      const videoTrack = this.pickPrimaryVideoTrack(p);
      return {
        identity: p.identity,
        name: p.name || p.identity,
        isLocal: p.isLocal,
        isCameraEnabled: p.isCameraEnabled,
        isMicrophoneEnabled: p.isMicrophoneEnabled,
        isScreenSharing: p.isScreenShareEnabled,
        isSpeaking: p.isSpeaking,
        hasVideoTrack: Boolean(videoTrack && !videoTrack.isMuted),
      };
    });

    this.tiles.set(list);
    const maxPage = Math.max(0, Math.ceil(list.length / PAGE_SIZE) - 1);
    if (this.currentPage() > maxPage) {
      this.currentPage.set(maxPage);
    }
  }

  private pickPrimaryVideoTrack(participant: Participant): TrackPublication | null {
    const screenPub = participant.getTrackPublication(Track.Source.ScreenShare);
    if (screenPub?.track && !screenPub.isMuted) {
      return screenPub;
    }
    const camPub = participant.getTrackPublication(Track.Source.Camera);
    if (camPub?.track && !camPub.isMuted) {
      return camPub;
    }
    return null;
  }

  private syncAllMediaElements(): void {
    const room = this.room;
    if (!room) return;

    const participants: Participant[] = [
      room.localParticipant,
      ...Array.from(room.remoteParticipants.values()),
    ];

    const activeVideoKeys = new Set<string>();

    for (const p of participants) {
      const container = this.hostEl.nativeElement.querySelector(
        `.lk-tile__media[data-identity="${CSS.escape(p.identity)}"]`
      ) as HTMLElement | null;

      if (!container) continue;

      const selectedPub = this.pickPrimaryVideoTrack(p);
      if (!selectedPub?.track) {
        container.querySelectorAll('video').forEach((el) => el.remove());
        continue;
      }

      const key = `${p.identity}:${selectedPub.trackSid}`;
      activeVideoKeys.add(key);

      let el = this.attachedVideoEls.get(key);
      if (!el) {
        el = selectedPub.track.attach();
        if (p.isLocal) {
          el.muted = true;
        }
        el.classList.toggle('lk-video-local', p.isLocal && selectedPub.source === Track.Source.Camera);
        el.classList.toggle('lk-video-screen', selectedPub.source === Track.Source.ScreenShare);
        this.attachedVideoEls.set(key, el);
      }

      if (el.parentElement !== container) {
        container.querySelectorAll('video').forEach((old) => old.remove());
        container.appendChild(el);
      }
    }

    for (const [key, el] of Array.from(this.attachedVideoEls.entries())) {
      if (!activeVideoKeys.has(key)) {
        el.remove();
        this.attachedVideoEls.delete(key);
      }
    }
  }

  private attachRemoteAudio(
    identity: string,
    pub: RemoteTrackPublication,
    track: RemoteTrack
  ): void {
    const container = this.audioContainer()?.nativeElement;
    if (!container) return;

    const key = `${identity}:${pub.trackSid}`;
    if (this.attachedAudioEls.has(key)) return;

    const el = track.attach();
    container.appendChild(el);
    this.attachedAudioEls.set(key, el);
  }

  private detachAndRemove(
    map: Map<string, HTMLMediaElement>,
    key: string,
    track: RemoteTrack
  ): void {
    const el = map.get(key);
    if (el) {
      track.detach(el);
      el.remove();
      map.delete(key);
    }
  }

  private detachParticipantMedia(identity: string): void {
    const prefix = `${identity}:`;
    for (const [key, el] of Array.from(this.attachedVideoEls.entries())) {
      if (key.startsWith(prefix)) {
        el.remove();
        this.attachedVideoEls.delete(key);
      }
    }
    for (const [key, el] of Array.from(this.attachedAudioEls.entries())) {
      if (key.startsWith(prefix)) {
        el.remove();
        this.attachedAudioEls.delete(key);
      }
    }
  }

  private clearAttachedMedia(): void {
    this.attachedVideoEls.forEach((el) => el.remove());
    this.attachedVideoEls.clear();
    this.attachedAudioEls.forEach((el) => el.remove());
    this.attachedAudioEls.clear();
  }

  private async cleanupRoom(): Promise<void> {
    const existing = this.room;
    this.room = null;
    this.clearAttachedMedia();
    if (existing) {
      existing.removeAllListeners();
      try {
        await existing.disconnect();
      } catch {
        // Ignore disconnect errors on cleanup
      }
    }
    this.connectionState.set(ConnectionState.Disconnected);
    this.livekitRoomName.set('');
    this.pinnedIdentity.set(null);
    this.currentPage.set(0);
    this.micEnabled.set(false);
    this.cameraEnabled.set(false);
    this.screenShareEnabled.set(false);
    this.tiles.set([]);
  }
}
