package com.api.product;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mockStatic;

import org.junit.jupiter.api.Test;
import org.springframework.boot.SpringApplication;

class ProductApplicationTests {

	@Test
	void applicationCanBeInstantiated() {
		assertThat(new ProductApplication()).isNotNull();
	}

	@Test
	void mainDelegatesStartupToSpringApplication() {
		try (var springApplication = mockStatic(SpringApplication.class)) {
			String[] args = {"--server.port=0"};

			ProductApplication.main(args);

			springApplication.verify(() -> SpringApplication.run(
					ProductApplication.class, args));
		}
	}
}
