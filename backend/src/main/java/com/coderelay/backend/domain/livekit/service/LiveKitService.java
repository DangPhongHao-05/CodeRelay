package com.coderelay.backend.domain.livekit.service;

import com.coderelay.backend.common.exception.entity.GlobalException;
import com.coderelay.backend.domain.auth.internal.entity.User;
import com.coderelay.backend.domain.auth.internal.service.UserService;
import com.coderelay.backend.domain.livekit.dto.request.LiveKitTokenRequestDto;
import com.coderelay.backend.domain.livekit.dto.response.LiveKitTokenResponseDto;
import com.coderelay.backend.domain.livekit.env.LiveKitEnv;
import com.coderelay.backend.domain.room.entity.Room;
import com.coderelay.backend.domain.room.entity.RoomParticipant;
import com.coderelay.backend.domain.room.entity.Team;
import com.coderelay.backend.domain.room.service.RoomParticipantService;
import com.coderelay.backend.domain.room.service.RoomService;
import com.coderelay.backend.domain.room.service.TeamService;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Objects;

@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
@RequiredArgsConstructor
@Service
public class LiveKitService {

	LiveKitEnv liveKitEnv;
	LiveKitTokenService liveKitTokenService;
	RoomService roomService;
	TeamService teamService;
	RoomParticipantService roomParticipantService;
	UserService userService;

	@Transactional(readOnly = true)
	public LiveKitTokenResponseDto createToken(Long userId, LiveKitTokenRequestDto request) {
		if (request == null || request.getRoomCode() == null || request.getRoomCode().trim().isEmpty()) {
			throw new GlobalException(GlobalException.Type.INVALID_REQUEST, "Mã phòng không được để trống");
		}

		Room room = roomService.findRoomByCodeOrThrow(request.getRoomCode());
		if (room.getStatus() != Room.Status.WAITING && room.getStatus() != Room.Status.IN_PROGRESS) {
			throw new GlobalException(GlobalException.Type.INVALID_REQUEST, "Phòng đã kết thúc hoặc bị hủy");
		}
		RoomParticipant participant = roomParticipantService.findActiveParticipantOrThrow(room.getId(), userId);

		if (participant.getTeamId() == null) {
			throw new GlobalException(GlobalException.Type.INVALID_REQUEST, "Bạn chưa được xếp vào đội thi nào");
		}

		if (request.getTeamId() != null && !Objects.equals(request.getTeamId(), participant.getTeamId())) {
			throw new GlobalException(
					GlobalException.Type.FORBIDDEN,
					"Bạn chỉ có thể tham gia cuộc gọi video của đội mình"
			);
		}

		Team team = teamService.findByIdAndRoomIdOrThrow(participant.getTeamId(), room.getId());
		User user = userService.findByIdOrThrow(userId);

		String token = liveKitTokenService.generateToken(user, participant, team.getLivekitRoomName());
		String identity = "user-" + user.getId();
		String participantName = (user.getDisplayName() != null && !user.getDisplayName().isBlank())
				? user.getDisplayName()
				: user.getUsername();

		return LiveKitTokenResponseDto.builder()
				.token(token)
				.wsUrl(liveKitEnv.URL)
				.livekitRoomName(team.getLivekitRoomName())
				.identity(identity)
				.participantName(participantName)
				.teamId(team.getId())
				.teamName(team.getName())
				.build();
	}

}
