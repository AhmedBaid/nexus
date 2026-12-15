# buy-01

An e-commerce marketplace built with **Spring Boot microservices** and an **Angular** frontend, fronted by a **Caddy** reverse proxy with HTTPS.
Users register as **clients** (browse products) or **sellers** (manage their own products and images).

## Architecture

```txt
                 Angular SPA (HTTPS via Caddy)
                              |
                              | https://yourdomain.com/api/
                              v
                       +-------------+
                       |    Caddy    | (HTTPS termination, /api/ prefix routing)
                       +-------------+
                              |
                              v
                       +--------------+        +-------------------+
                       | api-gateway  |------->| discovery-service |  (Eureka)
                       +--------------+        +-------------------+
                        |      |      |      |
               +--------+      |      +------+------+
               v               v             v      v
        user-service   product-service   media-service   order-service
               |               |                |              |
            user-db       product-mongo     media-mongo     order-mongo
                                              |
                                        media-storage
                                        (S3-compatible)
```

| Service             | Role                                                           | Data                                                       |
| ------------------- | -------------------------------------------------------------- | ---------------------------------------------------------- |
| `caddy`             | HTTPS termination, static asset serving, and reverse proxy     | none                                                       |
| `api-gateway`       | Single entry point: routing, CORS, JWT validation              | none                                                       |
| `discovery-service` | Eureka service registry                                        | none                                                       |
| `user-service`      | Registration, login (JWT), profiles, roles `CLIENT` / `SELLER` | MongoDB (`user-db`)                                        |
| `product-service`   | Product catalog (CRUD, ownership)                              | MongoDB (`product-mongo`)                                  |
| `media-service`     | Image upload and download (2 MB limit, content checks)         | MongoDB (`media-mongo`) + object storage (`media-storage`) |
| `order-service`     | Carts, addresses, checkout, order management, and analytics    | MongoDB (`order-mongo`)                                    |

**Tech stack:** Java 21, Spring Boot 4, Spring Security, Spring Cloud (Gateway, Eureka), MongoDB 7,
S3-compatible object storage (`pgsty/minio`), Docker Compose, Angular, Caddy (HTTPS), Jenkins, and SonarQube.

## Security model

- **Caddy** terminates TLS/HTTPS for the domain and securely proxies paths starting with `/api/` to the backend gateway.
- The **gateway** validates the JWT. The downstream services do not check it again.
- The gateway forwards the identity in two headers, `X-User-Id` and `X-User-Role`
  (names are configurable with `AUTH_USER_ID_HEADER` / `AUTH_USER_ROLE_HEADER`).
  It must remove any such header sent by the client before setting its own.
- Product and Media trust those headers, so **they are never published to the outside**.
- Writes need the `SELLER` role. Only the owner of a product or image can modify or delete it
  (reported as `404` for anyone else).
- Passwords are hashed with BCrypt in the User Service. <!-- TODO: confirm with the user-service owner -->

## API documentation

The OpenAPI documentation of each service is published here:

| Service         | Documentation                                                                                           |
| --------------- | ------------------------------------------------------------------------------------------------------- |
| User service    | <https://registry.scalar.com/@default-team-wyzcr/apis/openapi-definition@v0#description/introduction>   |
| Product service | <https://registry.scalar.com/@default-team-wyzcr/apis/openapi-definition-2@v1#description/introduction> |
| Media service   | <https://registry.scalar.com/@default-team-wyzcr/apis/openapi-definition-3@v0#description/introduction> |

Each service also serves its own spec at `/v3/api-docs` (and Swagger UI at `/swagger-ui.html`)
when it is running. Development ports are exposed by `make run-dev`. Re-publish the registry copy whenever an endpoint changes.

### Endpoints at a glance

All external API calls go through Caddy via HTTPS at `https://yourdomain.com/api/` (which strips or forwards the prefix to the gateway at `http://api-gateway:8080`).

| Service | Method and path                                              | Access                                    |
| ------- | ------------------------------------------------------------ | ----------------------------------------- |
| User    | `POST /api/auth/register`, `POST /api/auth/login`            | public                                    |
| User    | `GET /api/profile/me`, `PUT /api/profile/me`                 | authenticated <!-- TODO: confirm path --> |
| Product | `GET /api/products`, `GET /api/products/{id}`                | public                                    |
| Product | `GET /api/products/me`                                       | SELLER                                    |
| Product | `POST /api/products`, `PUT /api/products/{id}`, `DELETE ...` | SELLER (owner)                            |
| Media   | `GET /api/media/images/{id}`                                 | public                                    |
| Media   | `POST /api/media/images`                                     | SELLER                                    |
| Media   | `DELETE /api/media/images/{id}`                              | SELLER (owner)                            |
| Order   | `POST /api/order/create`, `GET /api/order/client`             | CLIENT                                    |
| Order   | `GET /api/order/client/{orderId}`, `POST /api/order/client/{groupId}/cancel` | CLIENT (owner) |
| Order   | `GET /api/order/seller`, `GET /api/order/seller/{orderId}`     | SELLER                                    |
| Order   | `POST /api/order/seller/{orderId}/status`                     | SELLER                                    |

Product lists are paged (`page`, `size`, `sort`; `size` is capped at 100).
The Order Service also provides cart and address management and client/seller order analytics. At checkout, it checks selected product details against the current catalog before creating the order.

### How products and images work together

1. **Create the product:** `POST /api/products` returns its `id`.
2. **Upload images:** `POST /api/media/images` as `multipart/form-data` with up to **5** `files` (2 MB each)
   and the product's `productId`. Only JPEG, PNG, GIF and WebP are accepted, and the content is checked,
   not just the filename or declared type.
3. **Read the product:** `GET /api/products/{id}` includes `imageUrls`, filled by the Media Service.
   - `[]` means the product has no images.
   - `null` means the images could not be loaded right now (Media unavailable). The product itself is still returned.

Deleting a product also deletes its images. A file upload without a `productId` is used for avatars.

### Errors

Errors share one JSON shape:

```json
{ "timestamp": "...", "status": 404, "error": "Not Found", "message": "Product not found: abc", "fieldErrors": null }
```

| Status | Meaning                                              |
| ------ | ---------------------------------------------------- |
| 400    | Invalid input, bad or oversized file, malformed JSON |
| 401    | Not authenticated                                    |
| 403    | Authenticated, but the role is not allowed           |
| 404    | Not found, or not owned by you                       |
| 409    | Selected product details changed; refresh the cart   |
| 503    | A required service is unavailable                    |

## Run it

Requirements: Docker with Compose and a valid `.env` file in the repository root. Define all required variables referenced by `compose.yml` and use the settings in [Configuration](#configuration) as a guide; no `.env.example` is included. Keep credentials and secrets out of source control.

```bash
# Production: build and start the production Compose stack (Caddy and containerized frontend).
make app
```

Stop the production stack with `make down-app`.

For development, use the Compose override to expose service and database ports:

```bash
make run-dev
```

Stop the development stack with `make down-app`. To run Angular locally with live reload, stop the Compose frontend first, then start the Angular development server:

```bash
docker compose stop frontend
cd frontend && npm ci && npm start
```

The Angular dev server is available at `http://localhost:4200` and proxies `/api/*` to the API gateway at `http://localhost:8080`. `make run-dev` also exposes backend and database ports for local debugging; do not expose these ports in production or shared environments.

## Jenkins CI/CD

The `Jenkinsfile` defines the automated pipeline:

1. **Checkout and secrets:** checks out the source and retrieves the deployment `.env` from Jenkins Credentials.
2. **Build:** builds Docker images for the backend services and the Angular frontend.
3. **Test:** runs the Java service test suites and Angular tests and generates JaCoCo/LCOV coverage reports.
4. **SonarQube:** analyzes every backend service and the frontend, then stops the pipeline if a Quality Gate fails.
5. **Publish to Nexus:** publishes Maven and Gradle artifacts and pushes the versioned Docker images to the Nexus Docker hosted repository.
6. **Deploy and health check:** runs Docker Compose and waits for container health checks.

After a successful deployment, the pipeline tags the images `last-successful`. If a failure happens after deployment starts, it attempts to restore those images. The first deployment has no previous release to restore. The pipeline sends success/failure email notifications; configure the Mailer plugin and SMTP in Jenkins for delivery.

### Tag-based releases

Releases are driven by Git tags. Tag a commit with a SemVer tag prefixed by `v` and push it:

```bash
git tag v1.0.0
git push origin v1.0.0
```

The pipeline detects the tag, extracts the version (`1.0.0`), and uses it everywhere for all six backend services and the frontend — it is never hardcoded in the `Jenkinsfile`:

- **Docker images** are built, published to Nexus, and deployed as `buy01/<service>:1.0.0` (and `nexus:8082/buy01/<service>:1.0.0`).
- **Maven artifacts** (`api-gateway`, `user-service`, `order-service`) are deployed to the `maven-releases` repository at version `1.0.0` via `-Drevision`.
- **Gradle artifacts** (`discovery-service`, `product-service`, `media-service`) are published to the `maven-releases` repository at version `1.0.0` via `-Prevision`.

Non-tag builds (regular commits and pull requests) publish `0.0.1-SNAPSHOT` artifacts to the snapshot repository and use `ci-<build-number>` Docker image tags, so CI builds never pollute the release repositories.

For tag builds to trigger, enable **Discover tags** on the Jenkins job: in a Multibranch Pipeline, add it under **Branch Sources → Behaviors → Discover tags**. Tag detection prefers Jenkins' `TAG_NAME` environment variable and otherwise falls back to `git describe --tags --exact-match`, so a workspace checked out at a tagged commit is also recognized.

### SonarQube code quality

SonarQube Community Edition is included in `sonarqube/compose.yml`. It stores its data, extensions, and logs in persistent Docker volumes and shares the `jenkins-sonarqube` network with Jenkins.

The project adds SonarQube analysis for:

- all five backend services, using the Maven or Gradle scanner and JaCoCo XML coverage reports;
- the Angular frontend, using `SonarScanner` and its LCOV coverage report;
- Quality Gates in Jenkins. Analysis runs before deployment and `waitForQualityGate` aborts the pipeline when a gate fails.

The analyses appear as separate SonarQube projects named `buy01-discovery-service`, `buy01-user-service`, `buy01-product-service`, `buy01-media-service`, `buy01-api-gateway`, and `buy01-frontend`.

For the first local setup, create the shared network and start both services from the repository root:

```bash
docker network create jenkins-sonarqube
make sonarqube
make up
```

Open SonarQube at <http://localhost:9000> (the initial local credentials are `admin` / `admin` if prompted), change the password, and create an analysis token under **My Account → Security**. Do not commit this token.

Configure Jenkins as follows:

1. Install the **SonarQube Scanner** plugin.
2. Add the token as a Jenkins **Secret text** credential.
3. Under **Manage Jenkins → System → SonarQube servers**, add a server named exactly `sonarqube`, use `http://sonarqube:9000` as its URL, and select the token credential.
4. Under **Manage Jenkins → Tools → SonarQube Scanner installations**, add an installation named exactly `SonarScanner` and enable automatic installation.
5. In SonarQube, add a webhook under **Administration → Configuration → Webhooks** with the URL `http://jenkins:8080/sonarqube-webhook/`. The trailing slash is required. This lets Jenkins receive the Quality Gate result.

Run the Jenkins pipeline after configuration. Reports and Quality Gate results are available at <http://localhost:9000>. To stop SonarQube without deleting its persisted data, run `docker compose -f sonarqube/compose.yml down`.

### Start and configure Jenkins

Jenkins needs access to the host Docker daemon to build images and control the application Compose stack. The included Docker image installs the Docker CLI and Compose plugin. Before starting Jenkins, verify that the host socket path mounted in `jenkins/compose.yaml` exists on your machine; the checked-in path is specific to the current host setup.

From the repository root, start Jenkins:

```bash
make up
```

Open <http://localhost:7070>. Retrieve the initial administrator password with:

```bash
docker exec jenkins cat /var/jenkins_home/secrets/initialAdminPassword
```

Complete the setup wizard and install the suggested plugins plus **Pipeline**, **Git**, **GitHub**, **Mailer**, and **SonarQube Scanner**.

Add the deployment environment file in **Manage Jenkins → Credentials** as a **Secret file** credential with ID `buy01-env-file`. The credential should contain the production `.env` values required by `compose.yml`. The pipeline copies this file into its workspace for deployment and removes the workspace copy afterward; keep the credential out of source control.

The pipeline uses the `nexus-maven-deployer` username/password credential for Maven, Gradle, and Docker publishing. In Nexus, create a **Docker (hosted)** repository with the HTTP connector port `8082`, enable the Docker Bearer Token Realm, and grant this credential permission to publish to it. The pipeline pushes tags such as `nexus:8082/buy01/api-gateway:ci-<build-number>`. Because this connector uses HTTP, configure the Docker daemon used by Jenkins to allow `nexus:8082` as an insecure registry.

Create a **Pipeline** job configured to use this repository and `Jenkinsfile` (or a Multibranch Pipeline). The pipeline listens for GitHub push events through the `githubPush()` trigger. It does not poll the repository, so configure a webhook to trigger builds.

### GitHub webhook with ngrok

For a Jenkins instance running on your development machine, ngrok can provide GitHub with a public HTTPS address that forwards to Jenkins on local port `7070`.

1. Install ngrok using `make ngrok`. The script installs it under `~/bin` and adds that directory to `.bashrc`; ensure `~/bin` is on the `PATH` in your current shell.
2. Configure your ngrok authtoken using `ngrok config add-authtoken YOUR_NGROK_TOKEN`. Replace the placeholder with your token; do not commit or share it.
3. Start the tunnel and leave it running while GitHub needs to reach Jenkins:

  ```bash
  ngrok http 7070
  ```

4. Copy the HTTPS forwarding address shown by ngrok, then in the GitHub repository open **Settings → Webhooks → Add webhook**. Set the **Payload URL** to `https://<your-ngrok-host>/github-webhook/`, choose `application/json`, and select **Just the push event**.
5. Save the webhook and check **Recent Deliveries** in GitHub. A successful delivery should trigger a new Jenkins build. Push a commit to verify the end-to-end flow.

The ngrok URL may change when the tunnel restarts; update the GitHub Payload URL if it does. The tunnel makes the Jenkins login page reachable from the internet, so use a strong administrator password and stop the tunnel with `Ctrl+C` when it is no longer needed. For a permanent deployment, use a secured, stable Jenkins hostname instead.

Stop Jenkins with `make down`.

## Configuration

Create a local `.env` file using the variables below. It is not committed, and no `.env.example` is included. Each service receives only the variables it needs.

| Variable                                       | Used by                       | Description                                |
| ---------------------------------------------- | ----------------------------- | ------------------------------------------ |
| `EUREKA_URL`                                   | all services                  | Discovery server URL                       |
| `AUTH_USER_ID_HEADER`, `AUTH_USER_ROLE_HEADER` | gateway, user, product, media | Identity header names                      |
| `secret_key`                                   | gateway, user                 | JWT signing secret                         |
| `API_GATEWAY_PORT`                             | gateway                       | Internal port                              |
| `DOMAIN_NAME`                                  | caddy                         | Domain name for automatic TLS/HTTPS        |
| `CORS_ALLOWED_ORIGINS`                         | gateway                       | Allowed frontend origin(s)                 |
| `USER_SERVICE_NAME`, `PRODUCT_SERVICE_NAME`, `MEDIA_SERVICE_NAME` | gateway | Eureka service IDs |
| `USERDB_*`                                     | user                          | User database host, name, credentials      |
| `PRODUCT_MONGO_*`, `PRODUCT_MONGO_URI`         | product                       | Product database                           |
| `MEDIA_MONGO_*`, `MEDIA_MONGO_URI`             | media                         | Media database                             |
| `ORDER_MONGO_*`, `ORDER_MONGO_URI`             | order                         | Order database                             |
| `MEDIA_STORAGE_*`                              | media, media-storage          | Storage endpoint, credentials, bucket name |

## Project structure

```txt
buy-01/
  api-gateway/         Spring Cloud Gateway
  discovery-service/   Eureka server
  user-service/        users, auth, profiles
  product-service/     product catalog
  media-service/       image upload and storage
  order-service/       cart, address, checkout, and order management
  caddy/               Caddyfile & reverse proxy configuration
  jenkins/             Jenkins container configuration
  sonarqube/           SonarQube Community container configuration
  compose.yml          full stack with Caddy HTTPS proxy
  compose.dev.yml      extra dev ports
  .env.example         configuration template
```

## Known limits

- Images stay in storage if a product is deleted while the Media Service is down.
- A product can have any number of images in total (the limit is 5 per upload request).
- Rate limiting and Kafka events are not implemented (both optional in the subject).
- HTTPS is fully configured and handled via Caddy (automatic Let's Encrypt certificates).

## Sonarqube Functionality
![SonarQube Functionality](./docs/images/sonarqube-functionality.png)
