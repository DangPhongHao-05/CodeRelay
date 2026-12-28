package com.coderelay.backend.domain.room.service;

import com.coderelay.backend.common.exception.entity.GlobalException;
import com.coderelay.backend.common.util.CodeGenerator;
import com.coderelay.backend.domain.auth.internal.entity.User;
import com.coderelay.backend.domain.auth.internal.repository.UserRepository;
import com.coderelay.backend.domain.room.dto.request.CreateRoomRequestDto;
import com.coderelay.backend.domain.room.dto.request.JoinRoomRequestDto;
import com.coderelay.backend.domain.room.dto.response.RoomParticipantResponseDto;
import com.coderelay.backend.domain.room.dto.response.RoomResponseDto;
import com.coderelay.backend.domain.room.dto.response.TeamResponseDto;
import com.coderelay.backend.domain.room.dto.response.TurnSwapRequestResponseDto;
import com.coderelay.backend.domain.room.entity.Room;
import com.coderelay.backend.domain.room.entity.RoomParticipant;
import com.coderelay.backend.domain.room.entity.Team;
import com.coderelay.backend.domain.room.mapper.RoomMapper;
import com.coderelay.backend.domain.room.repository.RoomRepository;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
@RequiredArgsConstructor
@Service
public class RoomService {

	RoomRepository roomRepository;
	TeamService teamService;
	RoomParticipantService roomParticipantService;
	TurnSwapRequestService turnSwapRequestService;
	RoomEventPublisher roomEventPublisher;
	UserRepository userRepository;
	RoomMapper roomMapper;

	@Transactional
	public RoomResponseDto createRoom(Long userId, CreateRoomRequestDto request) {
		if (request == null || request.getName() == null || request.getName().trim().isEmpty()) {
			throw new GlobalException(GlobalException.Type.INVALID_REQUEST, "Tên phòng không được để trống");
		}

		Room.Mode mode = request.getMode() != null ? request.getMode() : Room.Mode.PRACTICE;
		Room.DifficultyFilter difficulty = request.getDifficultyFilter() != null
				? request.getDifficultyFilter()
				: Room.DifficultyFilter.EASY;
		int turnDurationSeconds = request.getTurnDurationSeconds() != null ? request.getTurnDurationSeconds() : 60;
		int matchDurationSeconds = request.getMatchDurationSeconds() != null ? request.getMatchDurationSeconds() : 1800;
		int maxTeams = mode == Room.Mode.PRACTICE
				? 1
				: (request.getMaxTeams() != null ? request.getMaxTeams() : 2);
		int maxMembersPerTeam = request.getMaxMembersPerTeam() != null ? request.getMaxMembersPerTeam() : 4;
		boolean isPrivate = Boolean.TRUE.equals(request.getIsPrivate());

		if (turnDurationSeconds < 15) {
			throw new GlobalException(GlobalException.Type.INVALID_REQUEST, "Thời gian mỗi lượt tối thiểu là 15 giây");
		}
		if (matchDurationSeconds < 60) {
			throw new GlobalException(GlobalException.Type.INVALID_REQUEST, "Thời gian trận đấu tối thiểu là 60 giây");
		}
		if (maxTeams < 1 || maxTeams > 16) {
			throw new GlobalException(GlobalException.Type.INVALID_REQUEST, "Số đội phải từ 1 đến 16");
		}
		if (maxMembersPerTeam < 1 || maxMembersPerTeam > 10) {
			throw new GlobalException(GlobalException.Type.INVALID_REQUEST, "Số thành viên mỗi đội phải từ 1 đến 10");
		}

		Room room = Room.builder()
				.code(generateUniqueRoomCode())
				.name(request.getName().trim())
				.hostId(userId)
				.mode(mode)
				.status(Room.Status.WAITING)
				.difficultyFilter(difficulty)
				.turnDurationSeconds(turnDurationSeconds)
				.matchDurationSeconds(matchDurationSeconds)
				.maxTeams(maxTeams)
				.maxMembersPerTeam(maxMembersPerTeam)
				.isPrivate(isPrivate)
				.build();

		Room savedRoom = roomRepository.save(room);
		List<Team> teams = teamService.createInitialTeams(savedRoom, request.getTeamName());
		roomParticipantService.addHost(savedRoom, teams.getFirst(), userId);

		if (!Boolean.TRUE.equals(savedRoom.getIsPrivate())) {
			roomEventPublisher.publishLobbyEvent("ROOM_CREATED", savedRoom.getCode());
		}

		return buildRoomResponse(savedRoom, userId);
	}

	@Transactional(readOnly = true)
	public List<RoomResponseDto> listRooms(Long userId) {
		List<Room> publicRooms = roomRepository.findByIsPrivateFalseAndStatusInOrderByCreatedAtDesc(
				List.of(Room.Status.WAITING, Room.Status.IN_PROGRESS)
		);

		List<Long> joinedRoomIds = roomParticipantService.findJoinedRoomIdsByUserId(userId);
		List<Room> joinedRooms = joinedRoomIds.isEmpty()
				? List.of()
				: roomRepository.findByIdInOrderByCreatedAtDesc(joinedRoomIds);

		Map<Long, Room> roomMap = new LinkedHashMap<>();
		for (Room room : publicRooms) {
			roomMap.put(room.getId(), room);
		}
		for (Room room : joinedRooms) {
			roomMap.putIfAbsent(room.getId(), room);
		}

		List<Room> combined = new ArrayList<>(roomMap.values());
		combined.sort(Comparator.comparing(Room::getCreatedAt).reversed());

		return combined.stream()
				.map(room -> buildRoomResponse(room, userId))
				.toList();
	}

	@Transactional(readOnly = true)
	public RoomResponseDto getRoomByCode(Long userId, String code) {
		Room room = findRoomByCodeOrThrow(code);
		return buildRoomResponse(room, userId);
	}

	@Transactional(readOnly = true)
	public RoomResponseDto getRoomById(Long userId, Long roomId) {
		Room room = roomRepository.findById(roomId)
				.orElseThrow(() -> new GlobalException(GlobalException.Type.NOT_FOUND, "Không tìm thấy phòng"));
		if (Boolean.TRUE.equals(room.getIsPrivate())
				&& !Objects.equals(room.getHostId(), userId)
				&& roomParticipantService.findParticipant(room.getId(), userId).isEmpty()) {
			throw new GlobalException(
					GlobalException.Type.FORBIDDEN,
					"Phòng riêng tư yêu cầu nhập mã phòng để tham gia"
			);
		}
		return buildRoomResponse(room, userId);
	}

	@Transactional
	public RoomResponseDto joinRoom(Long userId, JoinRoomRequestDto request) {
		if (request == null || request.getCode() == null || request.getCode().trim().isEmpty()) {
			throw new GlobalException(GlobalException.Type.INVALID_REQUEST, "Mã phòng không được để trống");
		}

		Room room = findRoomByCodeOrThrow(request.getCode());

		if (room.getStatus() != Room.Status.WAITING && room.getStatus() != Room.Status.IN_PROGRESS) {
			throw new GlobalException(GlobalException.Type.INVALID_REQUEST, "Phòng này đã kết thúc hoặc bị hủy");
		}

		List<Team> teams = teamService.findByRoomId(room.getId());
		RoomParticipant participant = roomParticipantService.joinRoom(room, userId, request.getTeamId(), teams);
		if (request.getTeamId() != null) {
			turnSwapRequestService.clearForUser(room.getId(), userId);
		}

		boolean isPending = participant.getStatus() == RoomParticipant.Status.PENDING;
		roomEventPublisher.publishRoomEvent(room.getCode(), isPending ? "JOIN_REQUEST" : "MEMBER_JOINED");
		if (!Boolean.TRUE.equals(room.getIsPrivate()) && !isPending) {
			roomEventPublisher.publishLobbyEvent("ROOM_UPDATED", room.getCode());
		}

		return buildRoomResponse(room, userId);
	}

	@Transactional
	public void leaveRoom(Long userId, String code) {
		Room room = findRoomByCodeOrThrow(code);
		roomParticipantService.leaveRoom(room.getId(), userId);
		turnSwapRequestService.clearForUser(room.getId(), userId);
		roomEventPublisher.publishRoomEvent(room.getCode(), "MEMBER_LEFT");
		if (!Boolean.TRUE.equals(room.getIsPrivate())) {
			roomEventPublisher.publishLobbyEvent("ROOM_UPDATED", room.getCode());
		}
	}

	@Transactional
	public RoomResponseDto approveJoinRequest(Long userId, String code, Long targetUserId) {
		Room room = findRoomByCodeOrThrow(code);
		if (room.getStatus() != Room.Status.WAITING && room.getStatus() != Room.Status.IN_PROGRESS) {
			throw new GlobalException(GlobalException.Type.INVALID_REQUEST, "Phòng này đã kết thúc hoặc bị hủy");
		}
		List<Team> teams = teamService.findByRoomId(room.getId());
		roomParticipantService.approveJoinRequest(room, userId, targetUserId, teams);
		roomEventPublisher.publishRoomEvent(room.getCode(), "JOIN_APPROVED");
		return buildRoomResponse(room, userId);
	}

	@Transactional
	public RoomResponseDto rejectJoinRequest(Long userId, String code, Long targetUserId) {
		Room room = findRoomByCodeOrThrow(code);
		roomParticipantService.rejectJoinRequest(room, userId, targetUserId);
		roomEventPublisher.publishRoomEvent(room.getCode(), "JOIN_REJECTED");
		return buildRoomResponse(room, userId);
	}

	@Transactional
	public RoomResponseDto updateCoHost(Long userId, String code, Long targetUserId, boolean coHost) {
		Room room = findRoomByCodeOrThrow(code);
		if (room.getStatus() != Room.Status.WAITING && room.getStatus() != Room.Status.IN_PROGRESS) {
			throw new GlobalException(GlobalException.Type.INVALID_REQUEST, "Phòng này đã kết thúc hoặc bị hủy");
		}
		roomParticipantService.setCoHost(room, userId, targetUserId, coHost);
		roomEventPublisher.publishRoomEvent(room.getCode(), "CO_HOST_UPDATED");
		return buildRoomResponse(room, userId);
	}

	@Transactional
	public RoomResponseDto kickParticipant(Long userId, String code, Long targetUserId) {
		Room room = findRoomByCodeOrThrow(code);
		if (room.getStatus() != Room.Status.WAITING && room.getStatus() != Room.Status.IN_PROGRESS) {
			throw new GlobalException(GlobalException.Type.INVALID_REQUEST, "Phòng này đã kết thúc hoặc bị hủy");
		}
		roomParticipantService.kickParticipant(room, userId, targetUserId);
		turnSwapRequestService.clearForUser(room.getId(), targetUserId);
		roomEventPublisher.publishRoomEvent(room.getCode(), "MEMBER_KICKED");
		if (!Boolean.TRUE.equals(room.getIsPrivate())) {
			roomEventPublisher.publishLobbyEvent("ROOM_UPDATED", room.getCode());
		}
		return buildRoomResponse(room, userId);
	}

	@Transactional
	public RoomResponseDto renameTeam(Long userId, String code, Long teamId, String name) {
		Room room = findRoomByCodeOrThrow(code);
		if (room.getStatus() != Room.Status.WAITING && room.getStatus() != Room.Status.IN_PROGRESS) {
			throw new GlobalException(GlobalException.Type.INVALID_REQUEST, "Phòng này đã kết thúc hoặc bị hủy");
		}
		if (!roomParticipantService.canManageJoinRequests(room, userId)) {
			throw new GlobalException(
					GlobalException.Type.FORBIDDEN,
					"Chỉ chủ phòng hoặc người đồng tổ chức mới có quyền đổi tên đội"
			);
		}
		teamService.renameTeam(room.getId(), teamId, name);
		roomEventPublisher.publishRoomEvent(room.getCode(), "TEAM_RENAMED");
		return buildRoomResponse(room, userId);
	}

	@Transactional
	public RoomResponseDto requestTurnSwap(Long userId, String code, Long targetUserId) {
		Room room = findRoomByCodeOrThrow(code);
		if (room.getStatus() != Room.Status.WAITING && room.getStatus() != Room.Status.IN_PROGRESS) {
			throw new GlobalException(GlobalException.Type.INVALID_REQUEST, "Phòng này đã kết thúc hoặc bị hủy");
		}
		if (targetUserId == null || Objects.equals(userId, targetUserId)) {
			throw new GlobalException(GlobalException.Type.INVALID_REQUEST, "Thành viên muốn đổi vị trí không hợp lệ");
		}

		RoomParticipant requester = roomParticipantService.findParticipant(room.getId(), userId)
				.filter(p -> p.getStatus() == RoomParticipant.Status.JOINED && p.getTeamId() != null && p.getTurnOrder() != null)
				.orElseThrow(() -> new GlobalException(GlobalException.Type.INVALID_REQUEST, "Bạn chưa tham gia đội thi nào"));

		RoomParticipant target = roomParticipantService.findParticipant(room.getId(), targetUserId)
				.filter(p -> p.getStatus() == RoomParticipant.Status.JOINED && p.getTeamId() != null && p.getTurnOrder() != null)
				.orElseThrow(() -> new GlobalException(GlobalException.Type.INVALID_REQUEST, "Thành viên được chọn không còn trong phòng"));

		if (!Objects.equals(requester.getTeamId(), target.getTeamId())) {
			throw new GlobalException(GlobalException.Type.INVALID_REQUEST, "Hai thành viên phải đang ở cùng một đội để đổi vị trí");
		}

		Optional<TurnSwapRequestService.PendingTurnSwap> reverseOpt =
				turnSwapRequestService.findReversePending(room.getId(), userId, targetUserId);
		if (reverseOpt.isPresent()) {
			roomParticipantService.swapTurnOrders(room.getId(), userId, targetUserId);
			turnSwapRequestService.clearForUser(room.getId(), userId);
			turnSwapRequestService.clearForUser(room.getId(), targetUserId);
		} else {
			turnSwapRequestService.createOrReplace(room.getId(), requester.getTeamId(), userId, targetUserId);
		}

		roomEventPublisher.publishRoomEvent(room.getCode(), "TURN_SWAP_UPDATED");
		return buildRoomResponse(room, userId);
	}

	@Transactional
	public RoomResponseDto acceptTurnSwap(Long userId, String code, String requestId) {
		Room room = findRoomByCodeOrThrow(code);
		if (room.getStatus() != Room.Status.WAITING && room.getStatus() != Room.Status.IN_PROGRESS) {
			throw new GlobalException(GlobalException.Type.INVALID_REQUEST, "Phòng này đã kết thúc hoặc bị hủy");
		}

		TurnSwapRequestService.PendingTurnSwap req = turnSwapRequestService.getOrThrow(room.getId(), requestId);
		if (!Objects.equals(req.targetUserId(), userId)) {
			throw new GlobalException(GlobalException.Type.FORBIDDEN, "Chỉ thành viên được yêu cầu mới có thể xác nhận đổi vị trí");
		}

		Optional<RoomParticipant> pAOpt = roomParticipantService.findParticipant(room.getId(), req.requesterUserId());
		Optional<RoomParticipant> pBOpt = roomParticipantService.findParticipant(room.getId(), req.targetUserId());
		boolean stillSameTeam = pAOpt.isPresent() && pBOpt.isPresent()
				&& pAOpt.get().getStatus() == RoomParticipant.Status.JOINED
				&& pBOpt.get().getStatus() == RoomParticipant.Status.JOINED
				&& Objects.equals(pAOpt.get().getTeamId(), req.teamId())
				&& Objects.equals(pBOpt.get().getTeamId(), req.teamId());

		if (!stillSameTeam) {
			turnSwapRequestService.remove(room.getId(), requestId);
			throw new GlobalException(GlobalException.Type.INVALID_REQUEST, "Thành viên không còn ở cùng đội để đổi vị trí");
		}

		roomParticipantService.swapTurnOrders(room.getId(), req.requesterUserId(), req.targetUserId());
		turnSwapRequestService.clearForUser(room.getId(), req.requesterUserId());
		turnSwapRequestService.clearForUser(room.getId(), req.targetUserId());
		roomEventPublisher.publishRoomEvent(room.getCode(), "TURN_SWAP_UPDATED");
		return buildRoomResponse(room, userId);
	}

	@Transactional
	public RoomResponseDto rejectTurnSwap(Long userId, String code, String requestId) {
		Room room = findRoomByCodeOrThrow(code);
		TurnSwapRequestService.PendingTurnSwap req = turnSwapRequestService.getOrThrow(room.getId(), requestId);
		if (!Objects.equals(req.targetUserId(), userId)) {
			throw new GlobalException(GlobalException.Type.FORBIDDEN, "Chỉ thành viên được yêu cầu mới có thể từ chối");
		}
		turnSwapRequestService.remove(room.getId(), requestId);
		roomEventPublisher.publishRoomEvent(room.getCode(), "TURN_SWAP_UPDATED");
		return buildRoomResponse(room, userId);
	}

	@Transactional
	public RoomResponseDto cancelTurnSwap(Long userId, String code, String requestId) {
		Room room = findRoomByCodeOrThrow(code);
		TurnSwapRequestService.PendingTurnSwap req = turnSwapRequestService.getOrThrow(room.getId(), requestId);
		if (!Objects.equals(req.requesterUserId(), userId)) {
			throw new GlobalException(GlobalException.Type.FORBIDDEN, "Chỉ người gửi mới có thể hủy yêu cầu");
		}
		turnSwapRequestService.remove(room.getId(), requestId);
		roomEventPublisher.publishRoomEvent(room.getCode(), "TURN_SWAP_UPDATED");
		return buildRoomResponse(room, userId);
	}

	@Transactional
	public RoomResponseDto closeRoom(Long userId, String code) {
		Room room = findRoomByCodeOrThrow(code);
		if (!roomParticipantService.isHost(room, userId)) {
			throw new GlobalException(GlobalException.Type.FORBIDDEN, "Chỉ chủ phòng mới có quyền tắt phòng");
		}
		if (room.getStatus() == Room.Status.WAITING || room.getStatus() == Room.Status.IN_PROGRESS) {
			room.setStatus(room.getStatus() == Room.Status.IN_PROGRESS ? Room.Status.FINISHED : Room.Status.CANCELLED);
			room.setEndedAt(Instant.now());
			room = roomRepository.save(room);
			roomParticipantService.removeAllParticipantsOnClose(room.getId());
			turnSwapRequestService.clearForRoom(room.getId());
			roomEventPublisher.publishRoomEvent(room.getCode(), "ROOM_CLOSED");
			roomEventPublisher.publishLobbyEvent("ROOM_CLOSED", room.getCode());
		}
		return buildRoomResponse(room, userId);
	}

	@Transactional(readOnly = true)
	public Room findRoomByCodeOrThrow(String rawCode) {
		if (rawCode == null || rawCode.trim().isEmpty()) {
			throw new GlobalException(GlobalException.Type.INVALID_REQUEST, "Mã phòng không hợp lệ");
		}
		String normalizedCode = rawCode.trim().toUpperCase();
		return roomRepository.findByCode(normalizedCode)
				.orElseThrow(() -> new GlobalException(GlobalException.Type.NOT_FOUND, "Không tìm thấy phòng với mã " + normalizedCode));
	}

	private String generateUniqueRoomCode() {
		for (int attempt = 0; attempt < 15; attempt++) {
			String candidate = CodeGenerator.generate(8);
			if (!roomRepository.existsByCode(candidate)) {
				return candidate;
			}
		}
		throw new GlobalException(
				GlobalException.Type.INTERNAL_SERVER_ERROR,
				"Không thể tạo mã phòng duy nhất"
		);
	}

	private RoomResponseDto buildRoomResponse(Room room, Long currentUserId) {
		List<Team> teams = teamService.findByRoomId(room.getId());
		List<RoomParticipant> activeParticipants = roomParticipantService.findActiveParticipants(room.getId());

		Optional<RoomParticipant> currentParticipantOpt = roomParticipantService.findParticipant(room.getId(), currentUserId);
		RoomParticipant currentParticipant = currentParticipantOpt.orElse(null);

		boolean isCurrentJoined = currentParticipant != null && currentParticipant.getStatus() == RoomParticipant.Status.JOINED;
		boolean isRoomHost = Objects.equals(room.getHostId(), currentUserId);
		boolean canSeeMembers = !Boolean.TRUE.equals(room.getIsPrivate()) || isCurrentJoined || isRoomHost;
		boolean canManageRequests = (isCurrentJoined || isRoomHost)
				&& roomParticipantService.canManageJoinRequests(room, currentUserId);

		List<RoomParticipant> pendingParticipants = canManageRequests
				? roomParticipantService.findPendingParticipants(room.getId())
				: List.of();

		Map<Long, Integer> memberCountByTeam = new HashMap<>();
		Long currentUserTeamId = null;
		for (RoomParticipant participant : activeParticipants) {
			if (participant.getTeamId() != null) {
				memberCountByTeam.merge(participant.getTeamId(), 1, Integer::sum);
			}
			if (Objects.equals(participant.getUserId(), currentUserId)
					&& participant.getStatus() == RoomParticipant.Status.JOINED) {
				currentUserTeamId = participant.getTeamId();
			}
		}

		Set<Long> userIdsToLoad = new HashSet<>();
		if (canSeeMembers) {
			for (RoomParticipant participant : activeParticipants) {
				userIdsToLoad.add(participant.getUserId());
			}
		}
		for (RoomParticipant participant : pendingParticipants) {
			userIdsToLoad.add(participant.getUserId());
		}

		Map<Long, User> userById = userIdsToLoad.isEmpty()
				? Map.of()
				: userRepository.findAllById(userIdsToLoad).stream()
				.collect(Collectors.toMap(User::getId, Function.identity()));

		List<RoomParticipantResponseDto> participantDtos = canSeeMembers
				? activeParticipants.stream()
				.map(participant -> toEnrichedParticipantDto(participant, userById))
				.toList()
				: List.of();

		List<RoomParticipantResponseDto> pendingDtos = pendingParticipants.stream()
				.map(participant -> toEnrichedParticipantDto(participant, userById))
				.toList();

		List<TurnSwapRequestResponseDto> turnSwapDtos = List.of();
		if (isCurrentJoined) {
			Map<Long, RoomParticipant> activeByUserId = activeParticipants.stream()
					.collect(Collectors.toMap(RoomParticipant::getUserId, Function.identity(), (a, b) -> a));

			turnSwapDtos = turnSwapRequestService.findForUser(room.getId(), currentUserId).stream()
					.filter(req -> {
						RoomParticipant r = activeByUserId.get(req.requesterUserId());
						RoomParticipant t = activeByUserId.get(req.targetUserId());
						return r != null && t != null
								&& r.getTeamId() != null
								&& Objects.equals(r.getTeamId(), t.getTeamId())
								&& Objects.equals(r.getTeamId(), req.teamId());
					})
					.map(req -> {
						RoomParticipant r = activeByUserId.get(req.requesterUserId());
						RoomParticipant t = activeByUserId.get(req.targetUserId());
						return TurnSwapRequestResponseDto.builder()
								.id(req.id())
								.teamId(req.teamId())
								.requesterUserId(req.requesterUserId())
								.requesterName(resolveUserDisplayName(userById.get(req.requesterUserId()), req.requesterUserId()))
								.requesterTurnOrder(r != null ? r.getTurnOrder() : null)
								.targetUserId(req.targetUserId())
								.targetName(resolveUserDisplayName(userById.get(req.targetUserId()), req.targetUserId()))
								.targetTurnOrder(t != null ? t.getTurnOrder() : null)
								.createdAt(req.createdAt())
								.build();
					})
					.toList();
		}

		List<TeamResponseDto> teamDtos = teams.stream()
				.map(team -> {
					TeamResponseDto dto = roomMapper.toTeamResponseDto(team);
					dto.setMemberCount(memberCountByTeam.getOrDefault(team.getId(), 0));
					return dto;
				})
				.toList();

		RoomResponseDto response = roomMapper.toRoomResponseDto(room);
		response.setTeams(teamDtos);
		response.setParticipants(participantDtos);
		response.setPendingParticipants(pendingDtos);
		response.setTurnSwapRequests(turnSwapDtos);
		response.setCurrentUserTeamId(currentUserTeamId);
		if (currentParticipant != null) {
			response.setCurrentUserRole(currentParticipant.getRole());
			response.setCurrentUserStatus(currentParticipant.getStatus());
		} else if (isRoomHost) {
			response.setCurrentUserRole(RoomParticipant.Role.HOST);
		}
		return response;
	}

	private RoomParticipantResponseDto toEnrichedParticipantDto(
			RoomParticipant participant,
			Map<Long, User> userById
	) {
		RoomParticipantResponseDto dto = roomMapper.toParticipantResponseDto(participant);
		User user = userById.get(participant.getUserId());
		if (user != null) {
			dto.setUsername(user.getUsername());
			dto.setDisplayName(user.getDisplayName());
			dto.setAvatarUrl(user.getAvatarUrl());
		}
		return dto;
	}

	private String resolveUserDisplayName(User user, Long fallbackUserId) {
		if (user != null) {
			if (user.getDisplayName() != null && !user.getDisplayName().isBlank()) {
				return user.getDisplayName();
			}
			if (user.getUsername() != null && !user.getUsername().isBlank()) {
				return user.getUsername();
			}
		}
		return "User #" + fallbackUserId;
	}

}
