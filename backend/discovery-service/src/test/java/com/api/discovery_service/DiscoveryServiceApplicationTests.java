package com.api.discovery_service;

import static org.mockito.Mockito.mockStatic;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.ApplicationContext;
import org.springframework.core.env.Environment;
import org.springframework.cloud.netflix.eureka.server.EnableEurekaServer;

@SpringBootTest
class DiscoveryServiceApplicationTests {

	@Autowired
	private ApplicationContext context;

	@Autowired
	private Environment environment;

	@Test
	void contextLoadsAndRegistersEurekaServerBeans() {
		org.junit.jupiter.api.Assertions.assertNotNull(context);
		org.junit.jupiter.api.Assertions.assertEquals("discovery-service",
				environment.getProperty("spring.application.name"));
		org.junit.jupiter.api.Assertions.assertTrue(
				DiscoveryServiceApplication.class.isAnnotationPresent(EnableEurekaServer.class));
	}

	@Test
	void mainDelegatesStartupToSpringApplication() {
		try (var springApplication = mockStatic(SpringApplication.class)) {
			String[] args = {"--server.port=0"};
			DiscoveryServiceApplication.main(args);

			springApplication.verify(() -> SpringApplication.run(
					DiscoveryServiceApplication.class, args));
		}
	}

}
