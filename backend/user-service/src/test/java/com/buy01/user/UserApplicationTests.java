package com.buy01.user;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mockStatic;

import org.junit.jupiter.api.Test;
import org.springframework.boot.SpringApplication;

class UserApplicationTests {

	@Test
	void applicationCanBeInstantiated() {
		assertThat(new UserApplication()).isNotNull();
	}

	@Test
	void mainDelegatesStartupToSpringApplication() {
		try (var springApplication = mockStatic(SpringApplication.class)) {
			String[] args = {"--server.port=0"};

			UserApplication.main(args);

			springApplication.verify(() -> SpringApplication.run(
					UserApplication.class, args));
		}
	}
}
