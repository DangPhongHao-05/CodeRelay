package com.coderelay.backend.domain.livekit.service;

import com.coderelay.backend.common.exception.entity.GlobalException;
import com.coderelay.backend.domain.auth.internal.entity.User;
import com.coderelay.backend.domain.livekit.env.LiveKitEnv;
import com.coderelay.backend.domain.room.entity.RoomParticipant;
import com.nimbusds.jose.util.JSONObjectUtils;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.stereotype.Service;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.InvalidKeyException;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
@RequiredArgsConstructor
@Service
public class LiveKitTokenService {

	private static final String HMAC_SHA256 = "HmacSHA256";
	private static final Base64.Encoder BASE64_URL_ENCODER = Base64.getUrlEncoder().withoutPadding();

	LiveKitEnv liveKitEnv;

	public String generateToken(
			User user,
			RoomParticipant participant,
			String livekitRoomName
	) {
		if (liveKitEnv.API_KEY == null || liveKitEnv.API_KEY.isBlank()
				|| liveKitEnv.API_SECRET == null || liveKitEnv.API_SECRET.isBlank()) {
			throw new GlobalException(
					GlobalException.Type.INTERNAL_SERVER_ERROR,
					"LiveKit chưa được cấu hình (thiếu LIVEKIT_API_KEY hoặc LIVEKIT_API_SECRET)"
			);
		}

		long nowEpochSeconds = Instant.now().getEpochSecond();
		long ttlSeconds = liveKitEnv.TOKEN_TTL_SECONDS > 0 ? liveKitEnv.TOKEN_TTL_SECONDS : 7200;
		String identity = "user-" + user.getId();
		String displayName = (user.getDisplayName() != null && !user.getDisplayName().isBlank())
				? user.getDisplayName()
				: user.getUsername();

		Map<String, Object> header = new LinkedHashMap<>();
		header.put("alg", "HS256");
		header.put("typ", "JWT");

		Map<String, Object> metadataMap = new LinkedHashMap<>();
		metadataMap.put("userId", user.getId());
		metadataMap.put("username", user.getUsername());
		if (user.getAvatarUrl() != null) {
			metadataMap.put("avatarUrl", user.getAvatarUrl());
		}
		if (participant.getTeamId() != null) {
			metadataMap.put("teamId", participant.getTeamId());
		}
		if (participant.getRole() != null) {
			metadataMap.put("role", participant.getRole().name());
		}

		Map<String, Object> videoGrant = new LinkedHashMap<>();
		videoGrant.put("room", livekitRoomName);
		videoGrant.put("roomJoin", true);
		videoGrant.put("canPublish", true);
		videoGrant.put("canSubscribe", true);
		videoGrant.put("canPublishData", true);

		Map<String, Object> payload = new LinkedHashMap<>();
		payload.put("iss", liveKitEnv.API_KEY);
		payload.put("sub", identity);
		payload.put("name", displayName);
		payload.put("nbf", nowEpochSeconds);
		payload.put("exp", nowEpochSeconds + ttlSeconds);
		payload.put("jti", UUID.randomUUID().toString());
		payload.put("metadata", JSONObjectUtils.toJSONString(metadataMap));
		payload.put("video", videoGrant);

		String encodedHeader = base64UrlEncode(JSONObjectUtils.toJSONString(header));
		String encodedPayload = base64UrlEncode(JSONObjectUtils.toJSONString(payload));
		String signingInput = encodedHeader + "." + encodedPayload;
		String signature = signHmacSha256(signingInput, liveKitEnv.API_SECRET);

		return signingInput + "." + signature;
	}

	private String base64UrlEncode(String value) {
		return BASE64_URL_ENCODER.encodeToString(value.getBytes(StandardCharsets.UTF_8));
	}

	private String signHmacSha256(String data, String secret) {
		try {
			Mac mac = Mac.getInstance(HMAC_SHA256);
			SecretKeySpec keySpec = new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), HMAC_SHA256);
			mac.init(keySpec);
			byte[] rawHmac = mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
			return BASE64_URL_ENCODER.encodeToString(rawHmac);
		} catch (NoSuchAlgorithmException | InvalidKeyException e) {
			throw new GlobalException(
					GlobalException.Type.INTERNAL_SERVER_ERROR,
					"Không thể ký token LiveKit",
					e
			);
		}
	}

}
