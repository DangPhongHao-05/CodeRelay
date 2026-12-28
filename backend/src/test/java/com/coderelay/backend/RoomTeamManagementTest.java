package com.coderelay.backend;

import com.coderelay.backend.common.exception.entity.GlobalException;
import com.coderelay.backend.domain.auth.internal.repository.UserRepository;
import com.coderelay.backend.domain.room.dto.response.RoomResponseDto;
import com.coderelay.backend.domain.room.dto.response.TeamResponseDto;
import com.coderelay.backend.domain.room.dto.response.TurnSwapRequestResponseDto;
import com.coderelay.backend.domain.room.entity.Room;
import com.coderelay.backend.domain.room.entity.RoomParticipant;
import com.coderelay.backend.domain.room.entity.Team;
import com.coderelay.backend.domain.room.mapper.RoomMapper;
import com.coderelay.backend.domain.room.repository.RoomParticipantRepository;
import com.coderelay.backend.domain.room.repository.RoomRepository;
import com.coderelay.backend.domain.room.repository.TeamRepository;
import com.coderelay.backend.domain.room.service.RoomEventPublisher;
import com.coderelay.backend.domain.room.service.RoomParticipantService;
import com.coderelay.backend.domain.room.service.RoomService;
import com.coderelay.backend.domain.room.service.TeamService;
import com.coderelay.backend.domain.room.service.TurnSwapRequestService;
import com.coderelay.backend.domain.room.websocket.RoomWebSocketHandler;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.atLeastOnce;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class RoomTeamManagementTest {

	@Mock
	TeamRepository teamRepository;

	@Mock
	RoomParticipantRepository participantRepository;

	@Mock
	RoomRepository roomRepository;

	@Mock
	UserRepository userRepository;

	@Mock
	RoomMapper roomMapper;

	@Mock
	RoomWebSocketHandler wsHandler;

	TeamService teamService;
	RoomParticipantService participantService;
	TurnSwapRequestService turnSwapRequestService;
	RoomService roomService;

	Room room;
	Team team1;
	Team team2;

	@BeforeEach
	void setUp() {
		teamService = new TeamService(teamRepository);
		participantService = new RoomParticipantService(participantRepository);
		turnSwapRequestService = new TurnSwapRequestService();
		roomService = new RoomService(
				roomRepository,
				teamService,
				participantService,
				turnSwapRequestService,
				new RoomEventPublisher(wsHandler),
				userRepository,
				roomMapper
		);

		room = Room.builder()
				.id(1L)
				.code("ROOM1234")
				.name("Competition Room")
				.hostId(100L)
				.mode(Room.Mode.COMPETITION)
				.status(Room.Status.WAITING)
				.isPrivate(false)
				.maxTeams(2)
				.maxMembersPerTeam(4)
				.build();

		Instant sameTime = Instant.parse("2026-12-28T15:00:00Z");
		team1 = Team.builder().id(10L).roomId(1L).name("Đội 1").livekitRoomName("lk-1").createdAt(sameTime).build();
		team2 = Team.builder().id(20L).roomId(1L).name("Đội 2").livekitRoomName("lk-2").createdAt(sameTime).build();

		lenient().when(teamRepository.save(any(Team.class))).thenAnswer(inv -> inv.getArgument(0));
		lenient().when(participantRepository.save(any(RoomParticipant.class))).thenAnswer(inv -> inv.getArgument(0));
		lenient().when(participantRepository.saveAll(anyList())).thenAnswer(inv -> inv.getArgument(0));
		lenient().when(roomMapper.toTeamResponseDto(any(Team.class))).thenAnswer(inv -> {
			Team t = inv.getArgument(0);
			return TeamResponseDto.builder().id(t.getId()).roomId(t.getRoomId()).name(t.getName()).createdAt(t.getCreatedAt()).build();
		});
		lenient().when(roomMapper.toRoomResponseDto(any(Room.class))).thenAnswer(inv -> {
			Room r = inv.getArgument(0);
			return RoomResponseDto.builder().id(r.getId()).code(r.getCode()).name(r.getName()).hostId(r.getHostId()).status(r.getStatus()).build();
		});
		lenient().when(roomMapper.toParticipantResponseDto(any(RoomParticipant.class))).thenAnswer(inv -> {
			RoomParticipant p = inv.getArgument(0);
			return com.coderelay.backend.domain.room.dto.response.RoomParticipantResponseDto.builder()
					.id(p.getId()).userId(p.getUserId()).teamId(p.getTeamId())
					.role(p.getRole()).turnOrder(p.getTurnOrder()).status(p.getStatus()).build();
		});
	}

	@Test
	void renameTeam_hostAndCoHostAllowed_memberForbidden_validatesBlankAndDuplicate() {
		RoomParticipant coHost = RoomParticipant.builder()
				.id(2L).roomId(1L).userId(150L).teamId(10L)
				.role(RoomParticipant.Role.CO_HOST).status(RoomParticipant.Status.JOINED).build();
		RoomParticipant member = RoomParticipant.builder()
				.id(3L).roomId(1L).userId(200L).teamId(10L)
				.role(RoomParticipant.Role.MEMBER).status(RoomParticipant.Status.JOINED).build();

		when(roomRepository.findByCode("ROOM1234")).thenReturn(Optional.of(room));
		when(teamRepository.findByRoomIdOrderByIdAsc(1L)).thenReturn(List.of(team1, team2));
		when(teamRepository.findByIdAndRoomId(20L, 1L)).thenReturn(Optional.of(team2));
		when(teamRepository.existsByRoomIdAndNameIgnoreCaseAndIdNot(1L, "Alpha", 20L)).thenReturn(false);
		when(teamRepository.existsByRoomIdAndNameIgnoreCaseAndIdNot(1L, "Đội 1", 20L)).thenReturn(true);
		when(participantRepository.findByRoomIdAndUserId(1L, 150L)).thenReturn(Optional.of(coHost));
		when(participantRepository.findByRoomIdAndUserId(1L, 200L)).thenReturn(Optional.of(member));
		when(participantRepository.findByRoomIdAndStatusOrderByJoinedAtAsc(1L, RoomParticipant.Status.JOINED))
				.thenReturn(List.of());
		when(participantRepository.findByRoomIdAndStatusOrderByJoinedAtAsc(1L, RoomParticipant.Status.PENDING))
				.thenReturn(List.of());

		GlobalException forbiddenEx = assertThrows(
				GlobalException.class,
				() -> roomService.renameTeam(200L, "ROOM1234", 20L, "Alpha")
		);
		assertEquals(HttpStatus.FORBIDDEN.value(), forbiddenEx.getCode());

		GlobalException blankEx = assertThrows(
				GlobalException.class,
				() -> roomService.renameTeam(100L, "ROOM1234", 20L, "   ")
		);
		assertEquals(HttpStatus.BAD_REQUEST.value(), blankEx.getCode());

		GlobalException dupEx = assertThrows(
				GlobalException.class,
				() -> roomService.renameTeam(100L, "ROOM1234", 20L, "Đội 1")
		);
		assertEquals(HttpStatus.CONFLICT.value(), dupEx.getCode());

		roomService.renameTeam(150L, "ROOM1234", 20L, "  Alpha  ");
		assertEquals("Alpha", team2.getName());

		roomService.renameTeam(100L, "ROOM1234", 20L, "Beta");
		assertEquals("Beta", team2.getName());
	}

	@Test
	void turnSwap_requestAndAccept_swapsTurnOrdersAndClearsRequest() {
		RoomParticipant p1 = RoomParticipant.builder()
				.id(1L).roomId(1L).userId(100L).teamId(10L)
				.role(RoomParticipant.Role.HOST).status(RoomParticipant.Status.JOINED)
				.turnOrder(1).joinedAt(Instant.now()).build();
		RoomParticipant p2 = RoomParticipant.builder()
				.id(2L).roomId(1L).userId(200L).teamId(10L)
				.role(RoomParticipant.Role.MEMBER).status(RoomParticipant.Status.JOINED)
				.turnOrder(2).joinedAt(Instant.now()).build();

		when(roomRepository.findByCode("ROOM1234")).thenReturn(Optional.of(room));
		when(teamRepository.findByRoomIdOrderByIdAsc(1L)).thenReturn(List.of(team1, team2));
		when(participantRepository.findByRoomIdAndUserId(1L, 100L)).thenReturn(Optional.of(p1));
		when(participantRepository.findByRoomIdAndUserId(1L, 200L)).thenReturn(Optional.of(p2));
		when(participantRepository.findByRoomIdAndStatusOrderByJoinedAtAsc(1L, RoomParticipant.Status.JOINED))
				.thenReturn(List.of(p1, p2));
		when(participantRepository.findByRoomIdAndStatusOrderByJoinedAtAsc(1L, RoomParticipant.Status.PENDING))
				.thenReturn(List.of());

		RoomResponseDto afterRequest = roomService.requestTurnSwap(100L, "ROOM1234", 200L);
		assertEquals(1, afterRequest.getTurnSwapRequests().size());
		TurnSwapRequestResponseDto swapReq = afterRequest.getTurnSwapRequests().getFirst();
		assertEquals(100L, swapReq.getRequesterUserId());
		assertEquals(200L, swapReq.getTargetUserId());
		assertEquals(1, p1.getTurnOrder());
		assertEquals(2, p2.getTurnOrder());

		// Requester cannot accept their own request
		GlobalException selfAcceptEx = assertThrows(
				GlobalException.class,
				() -> roomService.acceptTurnSwap(100L, "ROOM1234", swapReq.getId())
		);
		assertEquals(HttpStatus.FORBIDDEN.value(), selfAcceptEx.getCode());

		// Target sees pending request and accepts
		RoomResponseDto targetView = roomService.getRoomByCode(200L, "ROOM1234");
		assertEquals(1, targetView.getTurnSwapRequests().size());

		RoomResponseDto afterAccept = roomService.acceptTurnSwap(200L, "ROOM1234", swapReq.getId());
		assertEquals(2, p1.getTurnOrder());
		assertEquals(1, p2.getTurnOrder());
		assertTrue(afterAccept.getTurnSwapRequests().isEmpty());
		verify(wsHandler, atLeastOnce()).broadcastToChannel(eq("ROOM1234"), contains("TURN_SWAP_UPDATED"));
	}

	@Test
	void turnSwap_rejectAndCancelAndCrossTeamAndMutual() {
		RoomParticipant p1 = RoomParticipant.builder()
				.id(1L).roomId(1L).userId(100L).teamId(10L)
				.role(RoomParticipant.Role.HOST).status(RoomParticipant.Status.JOINED)
				.turnOrder(1).joinedAt(Instant.now()).build();
		RoomParticipant p2 = RoomParticipant.builder()
				.id(2L).roomId(1L).userId(200L).teamId(10L)
				.role(RoomParticipant.Role.MEMBER).status(RoomParticipant.Status.JOINED)
				.turnOrder(2).joinedAt(Instant.now()).build();
		RoomParticipant pOtherTeam = RoomParticipant.builder()
				.id(3L).roomId(1L).userId(300L).teamId(20L)
				.role(RoomParticipant.Role.MEMBER).status(RoomParticipant.Status.JOINED)
				.turnOrder(1).joinedAt(Instant.now()).build();

		when(roomRepository.findByCode("ROOM1234")).thenReturn(Optional.of(room));
		when(teamRepository.findByRoomIdOrderByIdAsc(1L)).thenReturn(List.of(team1, team2));
		when(participantRepository.findByRoomIdAndUserId(1L, 100L)).thenReturn(Optional.of(p1));
		when(participantRepository.findByRoomIdAndUserId(1L, 200L)).thenReturn(Optional.of(p2));
		when(participantRepository.findByRoomIdAndUserId(1L, 300L)).thenReturn(Optional.of(pOtherTeam));
		when(participantRepository.findByRoomIdAndStatusOrderByJoinedAtAsc(1L, RoomParticipant.Status.JOINED))
				.thenReturn(List.of(p1, p2, pOtherTeam));
		when(participantRepository.findByRoomIdAndStatusOrderByJoinedAtAsc(1L, RoomParticipant.Status.PENDING))
				.thenReturn(List.of());

		// Cross-team swap rejected
		GlobalException crossTeamEx = assertThrows(
				GlobalException.class,
				() -> roomService.requestTurnSwap(100L, "ROOM1234", 300L)
		);
		assertEquals(HttpStatus.BAD_REQUEST.value(), crossTeamEx.getCode());

		// Reject clears without swapping
		String req1Id = roomService.requestTurnSwap(100L, "ROOM1234", 200L)
				.getTurnSwapRequests().getFirst().getId();
		RoomResponseDto afterReject = roomService.rejectTurnSwap(200L, "ROOM1234", req1Id);
		assertTrue(afterReject.getTurnSwapRequests().isEmpty());
		assertEquals(1, p1.getTurnOrder());
		assertEquals(2, p2.getTurnOrder());

		// Cancel by requester clears without swapping
		String req2Id = roomService.requestTurnSwap(100L, "ROOM1234", 200L)
				.getTurnSwapRequests().getFirst().getId();
		RoomResponseDto afterCancel = roomService.cancelTurnSwap(100L, "ROOM1234", req2Id);
		assertTrue(afterCancel.getTurnSwapRequests().isEmpty());
		assertEquals(1, p1.getTurnOrder());
		assertEquals(2, p2.getTurnOrder());

		// Mutual request swaps immediately
		roomService.requestTurnSwap(100L, "ROOM1234", 200L);
		RoomResponseDto afterMutual = roomService.requestTurnSwap(200L, "ROOM1234", 100L);
		assertEquals(2, p1.getTurnOrder());
		assertEquals(1, p2.getTurnOrder());
		assertTrue(afterMutual.getTurnSwapRequests().isEmpty());
	}

	@Test
	void switchTeam_fromTeam1Turn1ToEmptyTeam2_assignsTurn1AndRecompactsTeam1() {
		RoomParticipant mover = RoomParticipant.builder()
				.id(1L).roomId(1L).userId(100L).teamId(10L)
				.role(RoomParticipant.Role.HOST).status(RoomParticipant.Status.JOINED)
				.turnOrder(1).joinedAt(Instant.parse("2026-12-28T15:00:01Z")).build();
		RoomParticipant teammate2 = RoomParticipant.builder()
				.id(2L).roomId(1L).userId(200L).teamId(10L)
				.role(RoomParticipant.Role.MEMBER).status(RoomParticipant.Status.JOINED)
				.turnOrder(2).joinedAt(Instant.parse("2026-12-28T15:00:02Z")).build();
		RoomParticipant teammate3 = RoomParticipant.builder()
				.id(3L).roomId(1L).userId(300L).teamId(10L)
				.role(RoomParticipant.Role.MEMBER).status(RoomParticipant.Status.JOINED)
				.turnOrder(3).joinedAt(Instant.parse("2026-12-28T15:00:03Z")).build();

		when(participantRepository.findByRoomIdAndUserId(1L, 100L)).thenReturn(Optional.of(mover));
		when(participantRepository.countByTeamIdAndStatus(20L, RoomParticipant.Status.JOINED)).thenReturn(0L);
		when(participantRepository.findByTeamIdAndStatus(20L, RoomParticipant.Status.JOINED))
				.thenReturn(List.of(mover));
		when(participantRepository.findByTeamIdAndStatus(10L, RoomParticipant.Status.JOINED))
				.thenReturn(List.of(teammate2, teammate3));

		RoomParticipant moved = participantService.joinRoom(room, 100L, 20L, List.of(team1, team2));

		assertEquals(20L, moved.getTeamId());
		assertEquals(1, moved.getTurnOrder());
		assertEquals(1, teammate2.getTurnOrder());
		assertEquals(2, teammate3.getTurnOrder());
	}

	@Test
	void leaveRoom_recompactsRemainingTeamMembers() {
		RoomParticipant leaver = RoomParticipant.builder()
				.id(1L).roomId(1L).userId(100L).teamId(10L)
				.role(RoomParticipant.Role.MEMBER).status(RoomParticipant.Status.JOINED)
				.turnOrder(1).joinedAt(Instant.parse("2026-12-28T15:00:01Z")).build();
		RoomParticipant remaining1 = RoomParticipant.builder()
				.id(2L).roomId(1L).userId(200L).teamId(10L)
				.role(RoomParticipant.Role.MEMBER).status(RoomParticipant.Status.JOINED)
				.turnOrder(2).joinedAt(Instant.parse("2026-12-28T15:00:02Z")).build();
		RoomParticipant remaining2 = RoomParticipant.builder()
				.id(3L).roomId(1L).userId(300L).teamId(10L)
				.role(RoomParticipant.Role.MEMBER).status(RoomParticipant.Status.JOINED)
				.turnOrder(3).joinedAt(Instant.parse("2026-12-28T15:00:03Z")).build();

		when(participantRepository.findByRoomIdAndUserId(1L, 100L)).thenReturn(Optional.of(leaver));
		when(participantRepository.findByTeamIdAndStatus(10L, RoomParticipant.Status.JOINED))
				.thenReturn(List.of(remaining1, remaining2));

		participantService.leaveRoom(1L, 100L);

		assertEquals(RoomParticipant.Status.LEFT, leaver.getStatus());
		assertNull(leaver.getTurnOrder());
		assertEquals(1, remaining1.getTurnOrder());
		assertEquals(2, remaining2.getTurnOrder());
	}

}
