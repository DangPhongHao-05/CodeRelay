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
@Table(name = "rooms")
public class Room {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	@Column(name = "id", nullable = false)
	Long id;

	@Column(name = "code", nullable = false, unique = true, length = 12)
	String code;

	@Column(name = "name", nullable = false)
	String name;

	@Column(name = "host_id", nullable = true)
	Long hostId;

	@Enumerated(EnumType.STRING)
	@Column(name = "mode", nullable = false)
	@Builder.Default
	Mode mode = Mode.PRACTICE;

	@Enumerated(EnumType.STRING)
	@Column(name = "status", nullable = false)
	@Builder.Default
	Status status = Status.WAITING;

	@Enumerated(EnumType.STRING)
	@Column(name = "difficulty_filter", nullable = false)
	@Builder.Default
	DifficultyFilter difficultyFilter = DifficultyFilter.EASY;

	@Column(name = "turn_duration_seconds", nullable = false)
	@Builder.Default
	Integer turnDurationSeconds = 60;

	@Column(name = "match_duration_seconds", nullable = false)
	@Builder.Default
	Integer matchDurationSeconds = 1800;

	@Column(name = "max_teams", nullable = false)
	@Builder.Default
	Integer maxTeams = 1;

	@Column(name = "max_members_per_team", nullable = false)
	@Builder.Default
	Integer maxMembersPerTeam = 4;

	@Column(name = "is_private", nullable = false)
	@Builder.Default
	Boolean isPrivate = false;

	@Column(name = "started_at", nullable = true)
	Instant startedAt;

	@Column(name = "ended_at", nullable = true)
	Instant endedAt;

	@Column(name = "created_at", nullable = false)
	Instant createdAt;

	public enum Mode {
		PRACTICE,
		COMPETITION
	}

	public enum Status {
		WAITING,
		IN_PROGRESS,
		FINISHED,
		CANCELLED
	}

	public enum DifficultyFilter {
		EASY,
		MEDIUM,
		HARD,
		MIXED
	}

	@PrePersist
	public void prePersist() {
		if (mode == null) {
			mode = Mode.PRACTICE;
		}
		if (status == null) {
			status = Status.WAITING;
		}
		if (difficultyFilter == null) {
			difficultyFilter = DifficultyFilter.EASY;
		}
		if (turnDurationSeconds == null) {
			turnDurationSeconds = 60;
		}
		if (matchDurationSeconds == null) {
			matchDurationSeconds = 1800;
		}
		if (maxTeams == null) {
			maxTeams = 1;
		}
		if (maxMembersPerTeam == null) {
			maxMembersPerTeam = 4;
		}
		if (isPrivate == null) {
			isPrivate = false;
		}
		if (createdAt == null) {
			createdAt = Instant.now();
		}
	}

}
