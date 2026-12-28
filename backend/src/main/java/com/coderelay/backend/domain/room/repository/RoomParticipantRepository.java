package com.coderelay.backend.domain.room.repository;

import com.coderelay.backend.domain.room.entity.RoomParticipant;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface RoomParticipantRepository extends JpaRepository<RoomParticipant, Long> {

	Optional<RoomParticipant> findByRoomIdAndUserId(Long roomId, Long userId);

	List<RoomParticipant> findByRoomIdAndStatusOrderByJoinedAtAsc(Long roomId, RoomParticipant.Status status);

	List<RoomParticipant> findByRoomIdAndStatusIn(Long roomId, List<RoomParticipant.Status> statuses);

	List<RoomParticipant> findByUserIdAndStatus(Long userId, RoomParticipant.Status status);

	List<RoomParticipant> findByTeamIdAndStatus(Long teamId, RoomParticipant.Status status);

	long countByTeamIdAndStatus(Long teamId, RoomParticipant.Status status);

}
