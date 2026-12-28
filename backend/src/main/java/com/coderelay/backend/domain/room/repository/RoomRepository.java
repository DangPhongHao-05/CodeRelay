package com.coderelay.backend.domain.room.repository;

import com.coderelay.backend.domain.room.entity.Room;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface RoomRepository extends JpaRepository<Room, Long> {

	Optional<Room> findByCode(String code);

	boolean existsByCode(String code);

	List<Room> findByIsPrivateFalseAndStatusInOrderByCreatedAtDesc(Collection<Room.Status> statuses);

	List<Room> findByIdInOrderByCreatedAtDesc(Collection<Long> ids);

}
