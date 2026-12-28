package com.coderelay.backend.domain.room.service;

import com.coderelay.backend.common.exception.entity.GlobalException;
import com.coderelay.backend.domain.room.entity.Room;
import com.coderelay.backend.domain.room.entity.RoomParticipant;
import com.coderelay.backend.domain.room.entity.Team;
import com.coderelay.backend.domain.room.repository.RoomParticipantRepository;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;
import java.util.Optional;

@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
@RequiredArgsConstructor
@Service
public class RoomParticipantService {

	RoomParticipantRepository roomParticipantRepository;

	@Transactional
	public RoomParticipant addHost(Room room, Team team, Long userId) {
		RoomParticipant host = RoomParticipant.builder()
				.roomId(room.getId())
				.teamId(team.getId())
				.userId(userId)
				.role(RoomParticipant.Role.HOST)
				.turnOrder(1)
				.isReady(true)
				.status(RoomParticipant.Status.JOINED)
				.joinedAt(Instant.now())
				.build();

		return roomParticipantRepository.save(host);
	}

	@Transactional
	public RoomParticipant joinRoom(Room room, Long userId, Long requestedTeamId, List<Team> teams) {
		if (teams.isEmpty()) {
			throw new GlobalException(GlobalException.Type.INTERNAL_SERVER_ERROR, "Phòng chưa có đội thi");
		}

		Optional<RoomParticipant> existingOpt = roomParticipantRepository.findByRoomIdAndUserId(room.getId(), userId);
		RoomParticipant existing = existingOpt.orElse(null);

		if (existing != null) {
			if (existing.getStatus() == RoomParticipant.Status.KICKED) {
				throw new GlobalException(GlobalException.Type.FORBIDDEN, "Bạn đã bị mời khỏi phòng này");
			}

			if (existing.getStatus() == RoomParticipant.Status.JOINED) {
				if (requestedTeamId != null && !Objects.equals(requestedTeamId, existing.getTeamId())) {
					Team targetTeam = resolveTargetTeam(room, teams, requestedTeamId);
					ensureTeamHasCapacity(room, targetTeam);
					Long previousTeamId = existing.getTeamId();
					int nextOrder = nextTurnOrder(targetTeam.getId(), userId);
					existing.setTeamId(targetTeam.getId());
					existing.setTurnOrder(nextOrder);
					RoomParticipant saved = roomParticipantRepository.save(existing);
					if (previousTeamId != null) {
						recompactTurnOrder(previousTeamId, userId);
					}
					return saved;
				}
				return existing;
			}
		}

		boolean isHostOrCoHost = Objects.equals(room.getHostId(), userId)
				|| (existing != null && (existing.getRole() == RoomParticipant.Role.HOST
				|| existing.getRole() == RoomParticipant.Role.CO_HOST));
		boolean requiresApproval = Boolean.TRUE.equals(room.getIsPrivate()) && !isHostOrCoHost;

		if (requiresApproval) {
			Long validatedTeamId = null;
			if (requestedTeamId != null) {
				Team targetTeam = teams.stream()
						.filter(t -> Objects.equals(t.getId(), requestedTeamId))
						.findFirst()
						.orElseThrow(() -> new GlobalException(GlobalException.Type.NOT_FOUND, "Đội thi không tồn tại trong phòng"));
				validatedTeamId = targetTeam.getId();
			}

			if (existing != null) {
				existing.setTeamId(validatedTeamId);
				existing.setStatus(RoomParticipant.Status.PENDING);
				existing.setLeftAt(null);
				existing.setJoinedAt(Instant.now());
				existing.setIsReady(false);
				return roomParticipantRepository.save(existing);
			}

			RoomParticipant pendingParticipant = RoomParticipant.builder()
					.roomId(room.getId())
					.teamId(validatedTeamId)
					.userId(userId)
					.role(RoomParticipant.Role.MEMBER)
					.isReady(false)
					.status(RoomParticipant.Status.PENDING)
					.joinedAt(Instant.now())
					.build();

			return roomParticipantRepository.save(pendingParticipant);
		}

		Team targetTeam = resolveTargetTeam(room, teams, requestedTeamId);
		ensureTeamHasCapacity(room, targetTeam);
		int nextOrder = nextTurnOrder(targetTeam.getId(), userId);

		if (existing != null) {
			existing.setTeamId(targetTeam.getId());
			existing.setStatus(RoomParticipant.Status.JOINED);
			existing.setLeftAt(null);
			existing.setJoinedAt(Instant.now());
			existing.setTurnOrder(nextOrder);
			if (Objects.equals(room.getHostId(), userId)) {
				existing.setRole(RoomParticipant.Role.HOST);
			}
			return roomParticipantRepository.save(existing);
		}

		RoomParticipant.Role initialRole = Objects.equals(room.getHostId(), userId)
				? RoomParticipant.Role.HOST
				: RoomParticipant.Role.MEMBER;

		RoomParticipant participant = RoomParticipant.builder()
				.roomId(room.getId())
				.teamId(targetTeam.getId())
				.userId(userId)
				.role(initialRole)
				.turnOrder(nextOrder)
				.isReady(false)
				.status(RoomParticipant.Status.JOINED)
				.joinedAt(Instant.now())
				.build();

		return roomParticipantRepository.save(participant);
	}

	@Transactional
	public void leaveRoom(Long roomId, Long userId) {
		RoomParticipant participant = roomParticipantRepository.findByRoomIdAndUserId(roomId, userId)
				.orElseThrow(() -> new GlobalException(GlobalException.Type.NOT_FOUND, "Bạn chưa tham gia phòng này"));

		boolean wasJoined = participant.getStatus() == RoomParticipant.Status.JOINED;
		Long previousTeamId = participant.getTeamId();

		if (wasJoined || participant.getStatus() == RoomParticipant.Status.PENDING) {
			participant.setStatus(RoomParticipant.Status.LEFT);
			participant.setLeftAt(Instant.now());
			participant.setIsReady(false);
			participant.setTurnOrder(null);
			roomParticipantRepository.save(participant);
			if (wasJoined && previousTeamId != null) {
				recompactTurnOrder(previousTeamId, userId);
			}
		}
	}

	@Transactional(readOnly = true)
	public Optional<RoomParticipant> findParticipant(Long roomId, Long userId) {
		return roomParticipantRepository.findByRoomIdAndUserId(roomId, userId);
	}

	@Transactional(readOnly = true)
	public List<RoomParticipant> findActiveParticipants(Long roomId) {
		return roomParticipantRepository.findByRoomIdAndStatusOrderByJoinedAtAsc(roomId, RoomParticipant.Status.JOINED);
	}

	@Transactional(readOnly = true)
	public List<RoomParticipant> findPendingParticipants(Long roomId) {
		return roomParticipantRepository.findByRoomIdAndStatusOrderByJoinedAtAsc(roomId, RoomParticipant.Status.PENDING);
	}

	@Transactional(readOnly = true)
	public boolean canManageJoinRequests(Room room, Long userId) {
		if (Objects.equals(room.getHostId(), userId)) {
			return true;
		}
		return roomParticipantRepository.findByRoomIdAndUserId(room.getId(), userId)
				.filter(p -> p.getStatus() == RoomParticipant.Status.JOINED)
				.map(p -> p.getRole() == RoomParticipant.Role.HOST || p.getRole() == RoomParticipant.Role.CO_HOST)
				.orElse(false);
	}

	@Transactional(readOnly = true)
	public boolean isHost(Room room, Long userId) {
		if (Objects.equals(room.getHostId(), userId)) {
			return true;
		}
		return roomParticipantRepository.findByRoomIdAndUserId(room.getId(), userId)
				.filter(p -> p.getStatus() == RoomParticipant.Status.JOINED)
				.map(p -> p.getRole() == RoomParticipant.Role.HOST)
				.orElse(false);
	}

	@Transactional
	public RoomParticipant approveJoinRequest(Room room, Long actorUserId, Long targetUserId, List<Team> teams) {
		if (!canManageJoinRequests(room, actorUserId)) {
			throw new GlobalException(
					GlobalException.Type.FORBIDDEN,
					"Chỉ chủ phòng hoặc người đồng tổ chức mới có quyền duyệt yêu cầu"
			);
		}

		RoomParticipant target = roomParticipantRepository.findByRoomIdAndUserId(room.getId(), targetUserId)
				.orElseThrow(() -> new GlobalException(GlobalException.Type.NOT_FOUND, "Không tìm thấy yêu cầu tham gia"));

		if (target.getStatus() != RoomParticipant.Status.PENDING) {
			throw new GlobalException(GlobalException.Type.INVALID_REQUEST, "Người dùng không ở trạng thái chờ duyệt");
		}

		Team targetTeam;
		if (target.getTeamId() != null) {
			Team requestedTeam = teams.stream()
					.filter(t -> Objects.equals(t.getId(), target.getTeamId()))
					.findFirst()
					.orElse(null);
			if (requestedTeam != null && hasTeamCapacity(room, requestedTeam)) {
				targetTeam = requestedTeam;
			} else {
				targetTeam = resolveTargetTeam(room, teams, null);
			}
		} else {
			targetTeam = resolveTargetTeam(room, teams, null);
		}

		int nextOrder = nextTurnOrder(targetTeam.getId(), targetUserId);
		target.setTeamId(targetTeam.getId());
		target.setStatus(RoomParticipant.Status.JOINED);
		target.setLeftAt(null);
		target.setJoinedAt(Instant.now());
		target.setTurnOrder(nextOrder);
		return roomParticipantRepository.save(target);
	}

	@Transactional
	public void rejectJoinRequest(Room room, Long actorUserId, Long targetUserId) {
		if (!canManageJoinRequests(room, actorUserId)) {
			throw new GlobalException(
					GlobalException.Type.FORBIDDEN,
					"Chỉ chủ phòng hoặc người đồng tổ chức mới có quyền duyệt yêu cầu"
			);
		}

		RoomParticipant target = roomParticipantRepository.findByRoomIdAndUserId(room.getId(), targetUserId)
				.orElseThrow(() -> new GlobalException(GlobalException.Type.NOT_FOUND, "Không tìm thấy yêu cầu tham gia"));

		if (target.getStatus() != RoomParticipant.Status.PENDING) {
			throw new GlobalException(GlobalException.Type.INVALID_REQUEST, "Người dùng không ở trạng thái chờ duyệt");
		}

		target.setStatus(RoomParticipant.Status.REJECTED);
		target.setLeftAt(Instant.now());
		target.setIsReady(false);
		roomParticipantRepository.save(target);
	}

	@Transactional
	public RoomParticipant setCoHost(Room room, Long actorUserId, Long targetUserId, boolean coHost) {
		if (!isHost(room, actorUserId)) {
			throw new GlobalException(
					GlobalException.Type.FORBIDDEN,
					"Chỉ chủ phòng mới có quyền bổ nhiệm người đồng tổ chức"
			);
		}

		if (Objects.equals(actorUserId, targetUserId)) {
			throw new GlobalException(GlobalException.Type.INVALID_REQUEST, "Không thể thay đổi vai trò của chính chủ phòng");
		}

		RoomParticipant target = roomParticipantRepository.findByRoomIdAndUserId(room.getId(), targetUserId)
				.orElseThrow(() -> new GlobalException(GlobalException.Type.NOT_FOUND, "Không tìm thấy thành viên trong phòng"));

		if (target.getRole() == RoomParticipant.Role.HOST) {
			throw new GlobalException(GlobalException.Type.INVALID_REQUEST, "Không thể thay đổi vai trò của chủ phòng");
		}

		if (target.getStatus() != RoomParticipant.Status.JOINED) {
			throw new GlobalException(GlobalException.Type.INVALID_REQUEST, "Chỉ có thể bổ nhiệm thành viên đang trong phòng");
		}

		target.setRole(coHost ? RoomParticipant.Role.CO_HOST : RoomParticipant.Role.MEMBER);
		return roomParticipantRepository.save(target);
	}

	@Transactional
	public void kickParticipant(Room room, Long actorUserId, Long targetUserId) {
		if (Objects.equals(actorUserId, targetUserId)) {
			throw new GlobalException(GlobalException.Type.INVALID_REQUEST, "Không thể tự loại chính mình khỏi phòng");
		}

		boolean actorIsHost = isHost(room, actorUserId);
		boolean actorIsCoHost = !actorIsHost && canManageJoinRequests(room, actorUserId);
		if (!actorIsHost && !actorIsCoHost) {
			throw new GlobalException(
					GlobalException.Type.FORBIDDEN,
					"Chỉ chủ phòng hoặc người đồng tổ chức mới có quyền loại thành viên"
			);
		}

		RoomParticipant target = roomParticipantRepository.findByRoomIdAndUserId(room.getId(), targetUserId)
				.orElseThrow(() -> new GlobalException(GlobalException.Type.NOT_FOUND, "Không tìm thấy thành viên trong phòng"));

		if (target.getRole() == RoomParticipant.Role.HOST || Objects.equals(room.getHostId(), targetUserId)) {
			throw new GlobalException(GlobalException.Type.FORBIDDEN, "Không thể loại chủ phòng");
		}

		if (actorIsCoHost && target.getRole() == RoomParticipant.Role.CO_HOST) {
			throw new GlobalException(
					GlobalException.Type.FORBIDDEN,
					"Người đồng tổ chức không thể loại người đồng tổ chức khác"
			);
		}

		if (target.getStatus() != RoomParticipant.Status.JOINED) {
			throw new GlobalException(GlobalException.Type.INVALID_REQUEST, "Thành viên không còn trong phòng");
		}

		Long previousTeamId = target.getTeamId();
		target.setStatus(RoomParticipant.Status.KICKED);
		target.setLeftAt(Instant.now());
		target.setIsReady(false);
		target.setTurnOrder(null);
		target.setRole(RoomParticipant.Role.MEMBER);
		roomParticipantRepository.save(target);

		if (previousTeamId != null) {
			recompactTurnOrder(previousTeamId, targetUserId);
		}
	}

	@Transactional
	public void swapTurnOrders(Long roomId, Long userAId, Long userBId) {
		RoomParticipant pA = roomParticipantRepository.findByRoomIdAndUserId(roomId, userAId)
				.orElseThrow(() -> new GlobalException(GlobalException.Type.INVALID_REQUEST, "Hai thành viên phải đang ở cùng một đội để đổi vị trí"));
		RoomParticipant pB = roomParticipantRepository.findByRoomIdAndUserId(roomId, userBId)
				.orElseThrow(() -> new GlobalException(GlobalException.Type.INVALID_REQUEST, "Hai thành viên phải đang ở cùng một đội để đổi vị trí"));

		boolean sameActiveTeam = pA.getStatus() == RoomParticipant.Status.JOINED
				&& pB.getStatus() == RoomParticipant.Status.JOINED
				&& pA.getTeamId() != null
				&& Objects.equals(pA.getTeamId(), pB.getTeamId())
				&& pA.getTurnOrder() != null
				&& pB.getTurnOrder() != null;

		if (!sameActiveTeam) {
			throw new GlobalException(GlobalException.Type.INVALID_REQUEST, "Hai thành viên phải đang ở cùng một đội để đổi vị trí");
		}

		Integer orderA = pA.getTurnOrder();
		Integer orderB = pB.getTurnOrder();
		pA.setTurnOrder(orderB);
		pB.setTurnOrder(orderA);
		roomParticipantRepository.saveAll(List.of(pA, pB));
	}

	@Transactional
	public void removeAllParticipantsOnClose(Long roomId) {
		List<RoomParticipant> toRemove = roomParticipantRepository.findByRoomIdAndStatusIn(
				roomId,
				List.of(RoomParticipant.Status.JOINED, RoomParticipant.Status.PENDING)
		);
		if (toRemove.isEmpty()) {
			return;
		}
		Instant now = Instant.now();
		for (RoomParticipant participant : toRemove) {
			participant.setStatus(RoomParticipant.Status.LEFT);
			participant.setLeftAt(now);
			participant.setIsReady(false);
		}
		roomParticipantRepository.saveAll(toRemove);
	}

	@Transactional(readOnly = true)
	public RoomParticipant findActiveParticipantOrThrow(Long roomId, Long userId) {
		RoomParticipant participant = roomParticipantRepository.findByRoomIdAndUserId(roomId, userId)
				.orElseThrow(() -> new GlobalException(GlobalException.Type.FORBIDDEN, "Bạn chưa tham gia phòng này"));

		if (participant.getStatus() != RoomParticipant.Status.JOINED) {
			throw new GlobalException(GlobalException.Type.FORBIDDEN, "Bạn không còn trong phòng này");
		}

		return participant;
	}

	@Transactional(readOnly = true)
	public List<Long> findJoinedRoomIdsByUserId(Long userId) {
		return roomParticipantRepository.findByUserIdAndStatus(userId, RoomParticipant.Status.JOINED)
				.stream()
				.map(RoomParticipant::getRoomId)
				.distinct()
				.toList();
	}

	private Team resolveTargetTeam(Room room, List<Team> teams, Long requestedTeamId) {
		if (requestedTeamId != null) {
			return teams.stream()
					.filter(t -> Objects.equals(t.getId(), requestedTeamId))
					.findFirst()
					.orElseThrow(() -> new GlobalException(GlobalException.Type.NOT_FOUND, "Đội thi không tồn tại trong phòng"));
		}

		return teams.stream()
				.filter(team -> roomParticipantRepository.countByTeamIdAndStatus(team.getId(), RoomParticipant.Status.JOINED)
						< room.getMaxMembersPerTeam())
				.findFirst()
				.orElseThrow(() -> new GlobalException(GlobalException.Type.INVALID_REQUEST, "Phòng đã đầy"));
	}

	private boolean hasTeamCapacity(Room room, Team team) {
		long currentCount = roomParticipantRepository.countByTeamIdAndStatus(team.getId(), RoomParticipant.Status.JOINED);
		return currentCount < room.getMaxMembersPerTeam();
	}

	private void ensureTeamHasCapacity(Room room, Team team) {
		if (!hasTeamCapacity(room, team)) {
			throw new GlobalException(GlobalException.Type.INVALID_REQUEST, "Đội thi đã đủ số lượng thành viên tối đa");
		}
	}

	private int nextTurnOrder(Long teamId, Long excludeUserId) {
		List<RoomParticipant> activeMembers = roomParticipantRepository.findByTeamIdAndStatus(teamId, RoomParticipant.Status.JOINED);
		return activeMembers.stream()
				.filter(p -> !Objects.equals(p.getUserId(), excludeUserId))
				.map(RoomParticipant::getTurnOrder)
				.filter(Objects::nonNull)
				.max(Integer::compareTo)
				.orElse(0) + 1;
	}

	private void recompactTurnOrder(Long teamId, Long excludeUserId) {
		List<RoomParticipant> remaining = roomParticipantRepository.findByTeamIdAndStatus(teamId, RoomParticipant.Status.JOINED)
				.stream()
				.filter(p -> !Objects.equals(p.getUserId(), excludeUserId))
				.sorted(Comparator
						.comparing(RoomParticipant::getTurnOrder, Comparator.nullsLast(Integer::compareTo))
						.thenComparing(RoomParticipant::getJoinedAt, Comparator.nullsLast(Instant::compareTo)))
				.toList();

		List<RoomParticipant> changed = new ArrayList<>();
		for (int i = 0; i < remaining.size(); i++) {
			RoomParticipant p = remaining.get(i);
			int expectedOrder = i + 1;
			if (!Objects.equals(p.getTurnOrder(), expectedOrder)) {
				p.setTurnOrder(expectedOrder);
				changed.add(p);
			}
		}

		if (!changed.isEmpty()) {
			roomParticipantRepository.saveAll(changed);
		}
	}

}
