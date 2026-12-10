
.PHONY: jenkins password clean-c down-jenkins app down-app test test-frontend test-backend sonarqube run-dev e2e nexus nexus-pwd

# Build and start Jenkins
jenkins:
	cd jenkins && docker compose up -d --build

# Display Jenkins initial admin password
password:
	docker exec -it jenkins bash -c 'cat /var/jenkins_home/secrets/initialAdminPassword'

# Stop and remove Jenkins containers
down-jenkins:
	cd jenkins && docker compose down

# run the application 
app:
	docker compose up -d --build --wait

# Stop and remove the application containers
down-app:
	docker compose down

# Remove all stopped containers
clean-c:
	docker rm -f $$(docker ps -aq)

# testing 
test-all: test-backend test-frontend

test-backend:
	@set -e; \
	for service in discovery-service user-service product-service media-service api-gateway order-service; do \
	    echo "Testing $$service"; \
	    case "$$service" in \
	        api-gateway|user-service|order-service) \
	            (cd "backend/$$service" && chmod +x mvnw && ./mvnw clean verify) ;; \
	        *) \
	            (cd "backend/$$service" && chmod +x gradlew && ./gradlew --no-daemon test) ;; \
	    esac; \
	done

test-frontend:
	cd frontend && npm ci && npm run test -- --watch=false

sonarqube:
	cd sonarqube && docker compose up -d

run-dev:
	docker compose -f compose.yml -f compose.dev.yml up -d --build --wait

e2e:
	cd frontend && npm run e2e

nexus:
	cd nexus && docker compose up -d

nexus-pwd:
	docker exec nexus cat /nexus-data/admin.password