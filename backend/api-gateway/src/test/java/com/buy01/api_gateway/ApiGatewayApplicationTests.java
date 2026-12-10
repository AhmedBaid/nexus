package com.buy01.api_gateway;

import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.mockito.Mockito.mockStatic;

import org.junit.jupiter.api.Test;
import org.springframework.boot.SpringApplication;

class ApiGatewayApplicationTests {

	@Test
	void applicationCanBeInstantiated() {
		assertNotNull(new ApiGatewayApplication());
	}

	@Test
	void mainDelegatesStartupToSpringApplication() {
		try (var springApplication = mockStatic(SpringApplication.class)) {
			String[] args = {"--server.port=0"};

			ApiGatewayApplication.main(args);

			springApplication.verify(() -> SpringApplication.run(
					ApiGatewayApplication.class, args));
		}
	}

}
