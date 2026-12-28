package com.coderelay.backend.domain.room.service;

import com.coderelay.backend.common.exception.entity.GlobalException;
import com.coderelay.backend.common.util.CodeGenerator;
import com.coderelay.backend.domain.room.entity.Room;
import com.coderelay.backend.domain.room.entity.Team;
import com.coderelay.backend.domain.room.repository.TeamRepository;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
@RequiredArgsConstructor
@Service
public class TeamService {

	TeamRepository teamRepository;

	@Transactional
	public List<Team> createInitialTeams(Room room, String firstTeamName) {
		int teamCount = room.getMode() == Room.Mode.COMPETITION ? room.getMaxTeams() : 1;
		String baseFirstName = (firstTeamName != null && !firstTeamName.trim().isEmpty())
				? firstTeamName.trim()
				: "Đội 1";

		Instant baseCreatedAt = Instant.now();
		List<Team> teams = new ArrayList<>(teamCount);
		for (int i = 1; i <= teamCount; i++) {
			String name = (i == 1) ? baseFirstName : "Đội " + i;
			String livekitRoomName = generateUniqueLiveKitRoomName(room.getCode(), i);

			Team team = Team.builder()
					.roomId(room.getId())
					.name(name)
					.livekitRoomName(livekitRoomName)
					.createdAt(baseCreatedAt.plusMillis((i - 1) * 10L))
					.build();

			teams.add(teamRepository.save(team));
		}

		return teams;
	}

	private String generateUniqueLiveKitRoomName(String roomCode, int teamIndex) {
		for (int attempt = 0; attempt < 10; attempt++) {
			String candidate = "coderelay-"
					+ roomCode.toLowerCase()
					+ "-team-"
					+ teamIndex
					+ "-"
					+ CodeGenerator.generate(6).toLowerCase();
			if (!teamRepository.existsByLivekitRoomName(candidate)) {
				return candidate;
			}
		}
		throw new GlobalException(
				GlobalException.Type.INTERNAL_SERVER_ERROR,
				"Không thể tạo định danh phòng LiveKit duy nhất"
		);
	}

	@Transactional(readOnly = true)
	public List<Team> findByRoomId(Long roomId) {
		return teamRepository.findByRoomIdOrderByIdAsc(roomId);
	}

	@Transactional
	public Team renameTeam(Long roomId, Long teamId, String rawName) {
		String trimmedName = rawName != null ? rawName.trim() : "";
		if (trimmedName.isEmpty()) {
			throw new GlobalException(GlobalException.Type.INVALID_REQUEST, "Tên đội không được để trống");
		}
		if (trimmedName.length() > 60) {
			throw new GlobalException(GlobalException.Type.INVALID_REQUEST, "Tên đội tối đa 60 ký tự");
		}

		Team team = findByIdAndRoomIdOrThrow(teamId, roomId);
		if (teamRepository.existsByRoomIdAndNameIgnoreCaseAndIdNot(roomId, trimmedName, teamId)) {
			throw new GlobalException(GlobalException.Type.ALREADY_EXISTS, "Tên đội đã tồn tại trong phòng này");
		}

		team.setName(trimmedName);
		return teamRepository.save(team);
	}

	@Transactional(readOnly = true)
	public Team findByIdOrThrow(Long id) {
		return teamRepository.findById(id)
				.orElseThrow(() -> new GlobalException(GlobalException.Type.NOT_FOUND, "Không tìm thấy đội thi"));
	}

	@Transactional(readOnly = true)
	public Team findByIdAndRoomIdOrThrow(Long teamId, Long roomId) {
		return teamRepository.findByIdAndRoomId(teamId, roomId)
				.orElseThrow(() -> new GlobalException(GlobalException.Type.NOT_FOUND, "Đội thi không thuộc phòng này"));
	}

}
