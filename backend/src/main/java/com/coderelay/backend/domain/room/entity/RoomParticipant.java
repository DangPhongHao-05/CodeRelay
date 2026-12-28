package com.coderelay.backend.domain.room.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.FieldDefaults;

import java.time.Instant;

@Entity
@FieldDefaults(level = AccessLevel.PRIVATE)
@Setter
@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Table(name = "room_participants")
public class RoomParticipant {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	@Column(name = "id", nullable = false)
	Long id;

	@Column(name = "room_id", nullable = false)
	Long roomId;

	@Column(name = "team_id", nullable = true)
	Long teamId;

	@Column(name = "user_id", nullable = false)
	Long userId;

	@Enumerated(EnumType.STRING)
	@Column(name = "role", nullable = false)
	@Builder.Default
	Role role = Role.MEMBER;

	@Column(name = "turn_order", nullable = true)
	Integer turnOrder;

	@Column(name = "is_ready", nullable = false)
	@Builder.Default
	Boolean isReady = false;

	@Enumerated(EnumType.STRING)
	@Column(name = "status", nullable = false)
	@Builder.Default
	Status status = Status.JOINED;

	@Column(name = "joined_at", nullable = false)
	Instant joinedAt;

	@Column(name = "left_at", nullable = true)
	Instant leftAt;

	public enum Role {
		HOST,
		CO_HOST,
		CAPTAIN,
		MEMBER
	}

	public enum Status {
		PENDING,
		JOINED,
		REJECTED,
		LEFT,
		KICKED
	}

	@PrePersist
	public void prePersist() {
		if (role == null) {
			role = Role.MEMBER;
		}
		if (isReady == null) {
			isReady = false;
		}
		if (status == null) {
			status = Status.JOINED;
		}
		if (joinedAt == null) {
			joinedAt = Instant.now();
		}
	}

}
