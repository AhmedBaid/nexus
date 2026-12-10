package com.buy_01.media_service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mockStatic;

import org.junit.jupiter.api.Test;
import org.springframework.boot.SpringApplication;

import com.api.media_service.MediaServiceApplication;

class MediaServiceApplicationTests {

	@Test
	void applicationCanBeInstantiated() {
		assertThat(new MediaServiceApplication()).isNotNull();
	}

	@Test
	void mainDelegatesStartupToSpringApplication() {
		try (var springApplication = mockStatic(SpringApplication.class)) {
			String[] args = {"--server.port=0"};

			MediaServiceApplication.main(args);

			springApplication.verify(() -> SpringApplication.run(
					MediaServiceApplication.class, args));
		}
	}

}
