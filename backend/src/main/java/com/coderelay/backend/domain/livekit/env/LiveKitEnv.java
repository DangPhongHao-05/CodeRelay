package com.coderelay.backend.domain.livekit.env;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public final class LiveKitEnv {

	@Value("${livekit.url:ws://localhost:7880}")
	public String URL;

	@Value("${livekit.api-key:}")
	public String API_KEY;

	@Value("${livekit.api-secret:}")
	public String API_SECRET;

	@Value("${livekit.token-ttl-seconds:7200}")
	public long TOKEN_TTL_SECONDS;

}
