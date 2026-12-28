import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ResponseDTO } from '../../../core/models/response-dto.model';
import {
  CreateRoomRequest,
  JoinRoomRequest,
  LiveKitTokenResponse,
  RoomDetail,
} from '../models/room.model';

@Injectable({ providedIn: 'root' })
export class RoomApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiUrl.replace(/\/+$/, '');

  private url(path: string): string {
    return `${this.baseUrl}${path}`;
  }

  createRoom(request: CreateRoomRequest): Promise<ResponseDTO<RoomDetail>> {
    return firstValueFrom(
      this.http.post<ResponseDTO<RoomDetail>>(this.url('/api/rooms'), request)
    );
  }

  listRooms(): Promise<ResponseDTO<RoomDetail[]>> {
    return firstValueFrom(
      this.http.get<ResponseDTO<RoomDetail[]>>(this.url('/api/rooms'))
    );
  }

  getRoomByCode(code: string): Promise<ResponseDTO<RoomDetail>> {
    return firstValueFrom(
      this.http.get<ResponseDTO<RoomDetail>>(
        this.url(`/api/rooms/${encodeURIComponent(code)}`)
      )
    );
  }

  getRoomById(id: number): Promise<ResponseDTO<RoomDetail>> {
    return firstValueFrom(
      this.http.get<ResponseDTO<RoomDetail>>(this.url(`/api/rooms/id/${id}`))
    );
  }

  joinRoom(request: JoinRoomRequest): Promise<ResponseDTO<RoomDetail>> {
    return firstValueFrom(
      this.http.post<ResponseDTO<RoomDetail>>(this.url('/api/rooms/join'), request)
    );
  }

  leaveRoom(code: string): Promise<ResponseDTO<void>> {
    return firstValueFrom(
      this.http.post<ResponseDTO<void>>(
        this.url(`/api/rooms/${encodeURIComponent(code)}/leave`),
        null
      )
    );
  }

  approveJoinRequest(
    code: string,
    targetUserId: number
  ): Promise<ResponseDTO<RoomDetail>> {
    return firstValueFrom(
      this.http.post<ResponseDTO<RoomDetail>>(
        this.url(
          `/api/rooms/${encodeURIComponent(code)}/join-requests/${targetUserId}/approve`
        ),
        null
      )
    );
  }

  rejectJoinRequest(
    code: string,
    targetUserId: number
  ): Promise<ResponseDTO<RoomDetail>> {
    return firstValueFrom(
      this.http.post<ResponseDTO<RoomDetail>>(
        this.url(
          `/api/rooms/${encodeURIComponent(code)}/join-requests/${targetUserId}/reject`
        ),
        null
      )
    );
  }

  updateCoHost(
    code: string,
    targetUserId: number,
    coHost: boolean
  ): Promise<ResponseDTO<RoomDetail>> {
    return firstValueFrom(
      this.http.post<ResponseDTO<RoomDetail>>(
        this.url(
          `/api/rooms/${encodeURIComponent(code)}/participants/${targetUserId}/co-host`
        ),
        { co_host: coHost }
      )
    );
  }

  kickParticipant(
    code: string,
    targetUserId: number
  ): Promise<ResponseDTO<RoomDetail>> {
    return firstValueFrom(
      this.http.post<ResponseDTO<RoomDetail>>(
        this.url(
          `/api/rooms/${encodeURIComponent(code)}/participants/${targetUserId}/kick`
        ),
        null
      )
    );
  }

  closeRoom(code: string): Promise<ResponseDTO<RoomDetail>> {
    return firstValueFrom(
      this.http.post<ResponseDTO<RoomDetail>>(
        this.url(`/api/rooms/${encodeURIComponent(code)}/close`),
        null
      )
    );
  }

  renameTeam(
    code: string,
    teamId: number,
    name: string
  ): Promise<ResponseDTO<RoomDetail>> {
    return firstValueFrom(
      this.http.post<ResponseDTO<RoomDetail>>(
        this.url(
          `/api/rooms/${encodeURIComponent(code)}/teams/${teamId}/rename`
        ),
        { name }
      )
    );
  }

  requestTurnSwap(
    code: string,
    targetUserId: number
  ): Promise<ResponseDTO<RoomDetail>> {
    return firstValueFrom(
      this.http.post<ResponseDTO<RoomDetail>>(
        this.url(`/api/rooms/${encodeURIComponent(code)}/turn-swap/request`),
        { target_user_id: targetUserId }
      )
    );
  }

  acceptTurnSwap(
    code: string,
    requestId: string
  ): Promise<ResponseDTO<RoomDetail>> {
    return firstValueFrom(
      this.http.post<ResponseDTO<RoomDetail>>(
        this.url(
          `/api/rooms/${encodeURIComponent(code)}/turn-swap/${encodeURIComponent(requestId)}/accept`
        ),
        null
      )
    );
  }

  rejectTurnSwap(
    code: string,
    requestId: string
  ): Promise<ResponseDTO<RoomDetail>> {
    return firstValueFrom(
      this.http.post<ResponseDTO<RoomDetail>>(
        this.url(
          `/api/rooms/${encodeURIComponent(code)}/turn-swap/${encodeURIComponent(requestId)}/reject`
        ),
        null
      )
    );
  }

  cancelTurnSwap(
    code: string,
    requestId: string
  ): Promise<ResponseDTO<RoomDetail>> {
    return firstValueFrom(
      this.http.post<ResponseDTO<RoomDetail>>(
        this.url(
          `/api/rooms/${encodeURIComponent(code)}/turn-swap/${encodeURIComponent(requestId)}/cancel`
        ),
        null
      )
    );
  }

  getLiveKitToken(
    roomCode: string,
    teamId?: number | null
  ): Promise<ResponseDTO<LiveKitTokenResponse>> {
    return firstValueFrom(
      this.http.post<ResponseDTO<LiveKitTokenResponse>>(
        this.url('/api/livekit/token'),
        {
          room_code: roomCode,
          team_id: teamId ?? null,
        }
      )
    );
  }
}
