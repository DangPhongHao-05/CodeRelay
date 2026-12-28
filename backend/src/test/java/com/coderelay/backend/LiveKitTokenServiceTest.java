package com.coderelay.backend;

import com.coderelay.backend.common.exception.entity.GlobalException;
import com.coderelay.backend.domain.auth.internal.entity.User;
import com.coderelay.backend.domain.livekit.env.LiveKitEnv;
import com.coderelay.backend.domain.livekit.service.LiveKitTokenService;
import com.coderelay.backend.domain.room.entity.RoomParticipant;
import com.nimbusds.jose.util.JSONObjectUtils;
import org.junit.jupiter.api.Test;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.text.ParseException;
import java.util.Base64;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class LiveKitTokenServiceTest {

	@Test
	void generateToken_shouldProduceValidHs256LiveKitJwtWithShortDevSecret() throws Exception {
		LiveKitEnv env = new LiveKitEnv();
		env.API_KEY = "devkey";
		env.API_SECRET = "secret";
		env.URL = "ws://localhost:7880";
		env.TOKEN_TTL_SECONDS = 3600;

		assertValidToken(env);
	}

	@Test
	void generateToken_shouldProduceValidHs256LiveKitJwtWithLongSecret() throws Exception {
		LiveKitEnv env = new LiveKitEnv();
		env.API_KEY = "APIabc123def456";
		env.API_SECRET = "super-long-production-livekit-secret-key-with-plenty-of-entropy-123456";
		env.URL = "wss://example.livekit.cloud";
		env.TOKEN_TTL_SECONDS = 7200;

		assertValidToken(env);
	}

	@Test
	void generateToken_shouldThrowWhenApiKeyOrSecretMissing() {
		LiveKitEnv env = new LiveKitEnv();
		env.API_KEY = "";
		env.API_SECRET = "secret";

		LiveKitTokenService service = new LiveKitTokenService(env);
		User user = User.builder().id(1L).username("alice").displayName("Alice").build();
		RoomParticipant participant = RoomParticipant.builder().teamId(10L).role(RoomParticipant.Role.HOST).build();

		assertThrows(GlobalException.class, () -> service.generateToken(user, participant, "coderelay-room-1"));

		env.API_KEY = "devkey";
		env.API_SECRET = "   ";
		assertThrows(GlobalException.class, () -> service.generateToken(user, participant, "coderelay-room-1"));
	}

	private void assertValidToken(LiveKitEnv env) throws Exception {
		LiveKitTokenService service = new LiveKitTokenService(env);
		User user = User.builder()
				.id(42L)
				.username("coder42")
				.displayName("Nguyen Van A")
				.avatarUrl("https://example.com/a.png")
				.build();
		RoomParticipant participant = RoomParticipant.builder()
				.id(7L)
				.roomId(3L)
				.teamId(11L)
				.userId(42L)
				.role(RoomParticipant.Role.HOST)
				.build();

		String token = service.generateToken(user, participant, "coderelay-abc12345-team-1-xyz");
		String[] parts = token.split("\\.");
		assertEquals(3, parts.length, "JWT must have 3 parts");

		// Verify HMAC-SHA256 signature
		Mac mac = Mac.getInstance("HmacSHA256");
		mac.init(new SecretKeySpec(env.API_SECRET.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
		String expectedSig = Base64.getUrlEncoder().withoutPadding()
				.encodeToString(mac.doFinal((parts[0] + "." + parts[1]).getBytes(StandardCharsets.UTF_8)));
		assertEquals(expectedSig, parts[2]);

		Map<String, Object> header = decodeJsonPart(parts[0]);
		assertEquals("HS256", header.get("alg"));
		assertEquals("JWT", header.get("typ"));

		Map<String, Object> payload = decodeJsonPart(parts[1]);
		assertEquals(env.API_KEY, payload.get("iss"));
		assertEquals("user-42", payload.get("sub"));
		assertEquals("Nguyen Van A", payload.get("name"));
		assertNotNull(payload.get("jti"));

		long nbf = ((Number) payload.get("nbf")).longValue();
		long exp = ((Number) payload.get("exp")).longValue();
		assertTrue(exp > nbf);
		assertEquals(env.TOKEN_TTL_SECONDS, exp - nbf);

		@SuppressWarnings("unchecked")
		Map<String, Object> video = (Map<String, Object>) payload.get("video");
		assertNotNull(video);
		assertEquals("coderelay-abc12345-team-1-xyz", video.get("room"));
		assertEquals(Boolean.TRUE, video.get("roomJoin"));
		assertEquals(Boolean.TRUE, video.get("canPublish"));
		assertEquals(Boolean.TRUE, video.get("canSubscribe"));
		assertEquals(Boolean.TRUE, video.get("canPublishData"));
	}

	private Map<String, Object> decodeJsonPart(String base64UrlPart) throws ParseException {
		String json = new String(Base64.getUrlDecoder().decode(base64UrlPart), StandardCharsets.UTF_8);
		return JSONObjectUtils.parse(json);
	}

}
