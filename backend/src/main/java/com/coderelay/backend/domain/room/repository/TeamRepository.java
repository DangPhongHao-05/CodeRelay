package com.coderelay.backend.domain.room.repository;

import com.coderelay.backend.domain.room.entity.Team;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface TeamRepository extends JpaRepository<Team, Long> {

	List<Team> findByRoomIdOrderByIdAsc(Long roomId);

	boolean existsByRoomIdAndNameIgnoreCaseAndIdNot(Long roomId, String name, Long id);

	Optional<Team> findByIdAndRoomId(Long id, Long roomId);

	boolean existsByLivekitRoomName(String livekitRoomName);

}
