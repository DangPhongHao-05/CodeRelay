import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { extractErrorMessage } from '../../../../core/services/http-error';
import { AppShellComponent } from '../../../../shared/components/app-shell/app-shell.component';
import { IconComponent } from '../../../../shared/components/icon/icon.component';
import { DifficultyFilter, RoomDetail, RoomMode } from '../../models/room.model';
import { RoomApiService } from '../../services/room-api.service';
import { RoomRealtimeService } from '../../services/room-realtime.service';

@Component({
  selector: 'app-rooms-lobby',
  standalone: true,
  imports: [FormsModule, RouterLink, AppShellComponent, IconComponent],
  template: `
    <app-shell [breadcrumbs]="[{ label: 'Phòng chơi' }]">
      <div class="lg-page-header">
        <div>
          <h1>Phòng luyện tập &amp; thi đấu</h1>
          <p>
            Tạo phòng mới, mời đồng đội bằng mã phòng và gọi video trực tiếp qua LiveKit.
          </p>
        </div>
        <button
          type="button"
          class="lg-btn lg-btn-secondary lg-btn-ui"
          (click)="loadRooms()"
          [disabled]="loadingRooms()"
          title="Làm mới danh sách phòng"
          aria-label="Làm mới danh sách phòng"
          style="padding: 0.5rem;"
        >
          <app-icon name="refresh" [size]="16" />
        </button>
      </div>

      @if (errorMessage()) {
        <div class="room-alert room-alert--danger" role="alert">
          <app-icon name="error" [size]="16" />
          <span>{{ errorMessage() }}</span>
        </div>
      }

      <div class="rooms-top-grid">
        <!-- Quick join by code -->
        <section class="lg-ui-card rooms-card">
          <div class="lg-ui-card__header">
            <h2>Tham gia bằng mã phòng</h2>
            <p>Nhập mã phòng gồm 8 ký tự do chủ phòng chia sẻ. Phòng riêng tư sẽ cần chủ phòng hoặc đồng tổ chức duyệt.</p>
          </div>
          <form class="join-form" (ngSubmit)="onJoinByCode()">
            <input
              type="text"
              name="joinCode"
              [(ngModel)]="joinCode"
              class="lg-input font-mono join-input"
              placeholder="VD: AB12CD34"
              maxlength="12"
              autocomplete="off"
              required
            />
            <button
              type="submit"
              class="lg-btn lg-btn-accent lg-btn-ui"
              [disabled]="joining() || !joinCode.trim()"
            >
              @if (joining()) {
                <span class="lg-spinner lg-spinner--sm" aria-hidden="true"></span>
              } @else {
                <app-icon name="door_open" [size]="16" />
              }
              <span>Vào phòng</span>
            </button>
          </form>
        </section>

        <!-- Create room -->
        <section class="lg-ui-card rooms-card">
          <div class="lg-ui-card__header">
            <h2>Tạo phòng mới</h2>
            <p>Cấu hình chế độ, độ khó và tự động khởi tạo kênh video LiveKit cho từng đội.</p>
          </div>

          <form class="create-form" (ngSubmit)="onCreateRoom()">
            <div class="form-row">
              <label class="form-field form-field--full">
                <span>Tên phòng</span>
                <input
                  type="text"
                  name="name"
                  [(ngModel)]="name"
                  class="lg-input"
                  placeholder="VD: Ôn thi thuật toán tối thứ 6"
                  required
                />
              </label>
            </div>

            <div class="form-row form-row--2">
              <label class="form-field">
                <span>Chế độ</span>
                <select name="mode" [(ngModel)]="mode" (ngModelChange)="onModeChange($event)" class="lg-input">
                  <option value="PRACTICE">Luyện tập (1 đội)</option>
                  <option value="COMPETITION">Thi đấu (nhiều đội)</option>
                </select>
              </label>

              <label class="form-field">
                <span>Độ khó</span>
                <select name="difficultyFilter" [(ngModel)]="difficultyFilter" class="lg-input">
                  <option value="EASY">Dễ (EASY)</option>
                  <option value="MEDIUM">Trung bình (MEDIUM)</option>
                  <option value="HARD">Khó (HARD)</option>
                  <option value="MIXED">Hỗn hợp (MIXED)</option>
                </select>
              </label>
            </div>

            <div class="form-row form-row--2">
              <label class="form-field">
                <span>Tên đội của bạn</span>
                <input
                  type="text"
                  name="teamName"
                  [(ngModel)]="teamName"
                  class="lg-input"
                  placeholder="VD: Đội Alpha"
                />
              </label>

              <label class="form-field">
                <span>Thành viên tối đa / đội</span>
                <input
                  type="number"
                  name="maxMembersPerTeam"
                  [(ngModel)]="maxMembersPerTeam"
                  class="lg-input"
                  min="1"
                  max="10"
                />
              </label>
            </div>

            <div class="form-row form-row--3">
              @if (mode === 'COMPETITION') {
                <label class="form-field">
                  <span>Số đội</span>
                  <input
                    type="number"
                    name="maxTeams"
                    [(ngModel)]="maxTeams"
                    class="lg-input"
                    min="2"
                    max="16"
                  />
                </label>
              }

              <label class="form-field">
                <span>Giây / lượt</span>
                <input
                  type="number"
                  name="turnDurationSeconds"
                  [(ngModel)]="turnDurationSeconds"
                  class="lg-input"
                  min="15"
                />
              </label>

              <label class="form-field">
                <span>Giây / trận</span>
                <input
                  type="number"
                  name="matchDurationSeconds"
                  [(ngModel)]="matchDurationSeconds"
                  class="lg-input"
                  min="60"
                />
              </label>
            </div>

            <div class="form-footer">
              <label class="checkbox-field">
                <input type="checkbox" name="isPrivate" [(ngModel)]="isPrivate" />
                <span>Phòng riêng tư (vào bằng mã và cần chủ phòng duyệt)</span>
              </label>

              <button
                type="submit"
                class="lg-btn lg-btn-accent lg-btn-ui"
                [disabled]="creating() || !name.trim()"
              >
                @if (creating()) {
                  <span class="lg-spinner lg-spinner--sm" aria-hidden="true"></span>
                } @else {
                  <app-icon name="plus" [size]="16" />
                }
                <span>Tạo phòng</span>
              </button>
            </div>
          </form>
        </section>
      </div>

      <!-- Room list -->
      <section class="lg-ui-card rooms-card" style="margin-top: 1.25rem;">
        <div class="lg-ui-card__header">
          <h2>Danh sách phòng đang mở</h2>
          <p>Bao gồm các phòng công khai và các phòng bạn đã tham gia.</p>
        </div>

        @if (loadingRooms()) {
          <div class="rooms-loading">
            <span class="lg-spinner lg-spinner--lg" aria-hidden="true"></span>
            <p class="text-muted">Đang tải danh sách phòng…</p>
          </div>
        } @else if (rooms().length === 0) {
          <div class="rooms-empty">
            <p class="text-muted">Chưa có phòng nào đang mở. Hãy tạo phòng đầu tiên ở phía trên!</p>
          </div>
        } @else {
          <div class="rooms-list">
            @for (room of rooms(); track room.id) {
              <article class="room-item">
                <div class="room-item__main">
                  <div class="room-item__title-row">
                    <h3 class="room-item__title">{{ room.name }}</h3>
                    @if (room.is_private) {
                      <span class="lg-badge" data-dot="false">Riêng tư</span>
                    }
                  </div>
                  <div class="room-item__meta">
                    <span class="lg-badge" [attr.data-tone]="room.mode === 'COMPETITION' ? 'warning' : 'info'">
                      {{ room.mode === 'COMPETITION' ? 'Thi đấu' : 'Luyện tập' }}
                    </span>
                    <span class="lg-badge" data-dot="false">{{ room.difficulty_filter }}</span>
                    <span class="room-item__stat">
                      <app-icon name="users" [size]="14" />
                      {{ room.participants.length }} / {{ room.max_teams * room.max_members_per_team }}
                    </span>
                    <span class="room-item__stat">
                      <app-icon name="clock" [size]="14" />
                      {{ room.turn_duration_seconds }}s / lượt
                    </span>
                  </div>
                </div>

                <a
                  [routerLink]="['/rooms', room.id]"
                  class="lg-btn lg-btn-secondary lg-btn-ui"
                >
                  <app-icon name="video" [size]="15" />
                  <span>{{ room.current_user_team_id ? 'Quay lại phòng' : 'Vào phòng' }}</span>
                </a>
              </article>
            }
          </div>
        }
      </section>
    </app-shell>
  `,
  styles: `
    .room-alert {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.75rem 1rem;
      border-radius: 0.5rem;
      font-size: 0.875rem;
      margin-bottom: 1rem;
      border: 1px solid transparent;
    }

    .room-alert--danger {
      color: rgb(var(--lg-danger-text));
      background: rgb(var(--lg-danger) / 0.08);
      border-color: rgb(var(--lg-danger) / 0.25);
    }

    .rooms-top-grid {
      display: grid;
      grid-template-columns: 1fr;
      gap: 1.25rem;
    }

    @media (min-width: 960px) {
      .rooms-top-grid {
        grid-template-columns: minmax(280px, 1fr) minmax(0, 1.8fr);
        align-items: start;
      }
    }

    .rooms-card {
      padding: 1.25rem;
    }

    .join-form {
      display: flex;
      gap: 0.5rem;
      flex-wrap: wrap;
    }

    .join-input {
      flex: 1 1 160px;
      text-transform: uppercase;
      letter-spacing: 0.06em;
    }

    .create-form {
      display: flex;
      flex-direction: column;
      gap: 0.875rem;
    }

    .form-row {
      display: grid;
      gap: 0.75rem;
      grid-template-columns: 1fr;
    }

    @media (min-width: 640px) {
      .form-row--2 {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
      .form-row--3 {
        grid-template-columns: repeat(3, minmax(0, 1fr));
      }
    }

    .form-field {
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
      font-size: 0.8125rem;
      font-weight: 500;
      color: rgb(var(--lg-ink-2));
    }

    .form-footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      flex-wrap: wrap;
      margin-top: 0.25rem;
    }

    .checkbox-field {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      font-size: 0.8125rem;
      color: rgb(var(--lg-ink-2));
      cursor: pointer;
    }

    .rooms-loading,
    .rooms-empty {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 0.5rem;
      padding: 2rem 1rem;
      text-align: center;
    }

    .rooms-list {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }

    .room-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      flex-wrap: wrap;
      padding: 1rem;
      border-radius: 0.75rem;
      background: rgb(var(--lg-surface-2));
      border: 1px solid var(--lg-hairline);
    }

    .room-item__main {
      display: flex;
      flex-direction: column;
      gap: 0.45rem;
      min-width: 0;
    }

    .room-item__title-row {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      flex-wrap: wrap;
    }

    .room-item__title {
      margin: 0;
      font-size: 0.95rem;
      font-weight: 600;
      color: rgb(var(--lg-ink));
    }

    .room-code {
      padding: 0.15rem 0.45rem;
      border-radius: 0.375rem;
      font-size: 0.75rem;
      background: rgb(var(--lg-surface-3));
      color: rgb(var(--lg-ink));
    }

    .room-item__meta {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      flex-wrap: wrap;
    }

    .room-item__stat {
      display: inline-flex;
      align-items: center;
      gap: 0.25rem;
      font-size: 0.8125rem;
      color: rgb(var(--lg-ink-3));
    }
  `,
})
export class RoomsLobbyComponent implements OnInit, OnDestroy {
  private readonly roomApi = inject(RoomApiService);
  private readonly roomRealtime = inject(RoomRealtimeService);
  private readonly router = inject(Router);

  private disconnectLobbyWs: (() => void) | null = null;
  private isRefreshInFlight = false;
  private pendingRefresh = false;

  readonly rooms = signal<RoomDetail[]>([]);
  readonly loadingRooms = signal(false);
  readonly creating = signal(false);
  readonly joining = signal(false);
  readonly errorMessage = signal<string | null>(null);

  joinCode = '';
  name = '';
  mode: RoomMode = 'PRACTICE';
  difficultyFilter: DifficultyFilter = 'EASY';
  teamName = '';
  maxTeams = 1;
  maxMembersPerTeam = 4;
  turnDurationSeconds = 60;
  matchDurationSeconds = 1800;
  isPrivate = false;

  ngOnInit(): void {
    void this.loadRooms();
    this.disconnectLobbyWs = this.roomRealtime.connectLobby(
      (event) => {
        if (event.type === 'LOBBY_UPDATED') {
          void this.refreshRoomsSilently();
        }
      },
      () => {
        void this.refreshRoomsSilently();
      }
    );
  }

  ngOnDestroy(): void {
    if (this.disconnectLobbyWs) {
      this.disconnectLobbyWs();
      this.disconnectLobbyWs = null;
    }
  }

  onModeChange(mode: RoomMode): void {
    if (mode === 'PRACTICE') {
      this.maxTeams = 1;
    } else if (this.maxTeams < 2) {
      this.maxTeams = 2;
    }
  }

  async loadRooms(): Promise<void> {
    this.loadingRooms.set(true);
    this.errorMessage.set(null);
    try {
      const response = await this.roomApi.listRooms();
      this.rooms.set(response.data ?? []);
    } catch (error) {
      this.errorMessage.set(extractErrorMessage(error, 'Không thể tải danh sách phòng.'));
    } finally {
      this.loadingRooms.set(false);
    }
  }

  private async refreshRoomsSilently(): Promise<void> {
    if (this.isRefreshInFlight) {
      this.pendingRefresh = true;
      return;
    }
    this.isRefreshInFlight = true;
    try {
      const response = await this.roomApi.listRooms();
      this.rooms.set(response.data ?? []);
    } catch {
      // Keep current room list on transient refresh error
    } finally {
      this.isRefreshInFlight = false;
      if (this.pendingRefresh) {
        this.pendingRefresh = false;
        void this.refreshRoomsSilently();
      }
    }
  }

  async onCreateRoom(): Promise<void> {
    if (!this.name.trim() || this.creating()) return;
    this.creating.set(true);
    this.errorMessage.set(null);

    try {
      const response = await this.roomApi.createRoom({
        name: this.name.trim(),
        mode: this.mode,
        difficulty_filter: this.difficultyFilter,
        turn_duration_seconds: Number(this.turnDurationSeconds) || 60,
        match_duration_seconds: Number(this.matchDurationSeconds) || 1800,
        max_teams: this.mode === 'PRACTICE' ? 1 : Number(this.maxTeams) || 2,
        max_members_per_team: Number(this.maxMembersPerTeam) || 4,
        is_private: this.isPrivate,
        team_name: this.teamName.trim() || undefined,
      });

      const created = response.data;
      if (created?.id) {
        await this.router.navigate(['/rooms', created.id]);
      } else {
        await this.loadRooms();
      }
    } catch (error) {
      this.errorMessage.set(extractErrorMessage(error, 'Không thể tạo phòng mới.'));
    } finally {
      this.creating.set(false);
    }
  }

  async onJoinByCode(): Promise<void> {
    const code = this.joinCode.trim().toUpperCase();
    if (!code || this.joining()) return;
    this.joining.set(true);
    this.errorMessage.set(null);

    try {
      const response = await this.roomApi.joinRoom({ code });
      const room = response.data;
      if (room?.id) {
        await this.router.navigate(['/rooms', room.id]);
      }
    } catch (error) {
      this.errorMessage.set(extractErrorMessage(error, 'Không thể tham gia phòng với mã này.'));
    } finally {
      this.joining.set(false);
    }
  }
}
