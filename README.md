# FocusFlow

A minimal Pomodoro productivity app, built to demonstrate an end-to-end **DevOps** workflow:

```
Developer push → GitHub → GitHub Actions (CI/CD) → Docker image → GHCR registry
              → Kubernetes deployment → running app → Prometheus → Grafana
```

![CI/CD](https://github.com/OCTehckie18/pomodoro-app/actions/workflows/ci-cd.yml/badge.svg)

## 1. The application

- 25 / 5 / 15 minute focus, short-break and long-break sessions (all configurable)
- Start, pause, resume, reset, skip; optional auto-start of the next session
- Session counter and "sessions until long break" indicator
- Daily tasks: add, complete, delete, clear completed
- Statistics: focus time today, sessions today, tasks done, all-time totals, 7-day chart
- Visual banner, browser notification and a Web Audio chime when a session ends
- Light / dark theme, responsive layout
- Data is persisted in the browser's `localStorage`; the backend only counts finished sessions for metrics

## 2. Architecture

```mermaid
flowchart LR
    Dev[Developer] -- git push --> GH[GitHub repo]
    GH -- triggers --> GA[GitHub Actions]
    GA -- lint / test / build --> GA
    GA -- docker push --> REG[(GHCR registry)]
    GA -- kubectl apply --> K8S

    subgraph K8S[Kubernetes cluster]
      SVC[Service :80] --> P1[Pod focusflow]
      SVC --> P2[Pod focusflow]
      SVC --> P3[Pod focusflow]
      PROM[Prometheus] -- scrape /metrics --> P1 & P2 & P3
      PROM -- kubelet cAdvisor --> NODES[Nodes]
      GRAF[Grafana] -- queries --> PROM
    end

    User[Browser] --> SVC
    Admin[You] --> GRAF
```

**One container, two parts.** The Docker image holds a FastAPI server that
(a) serves the built React app and (b) exposes `/health`, `/metrics` and `/api/*`.
One image = one thing to build, scan, deploy and scale.

```
pomodoro-app/
├── frontend/            React + TypeScript + Vite + Tailwind (timer, tasks, stats) + unit tests
├── backend/             FastAPI: /health, /metrics, /api/sessions + pytest tests
├── Dockerfile           multi-stage build (node build → python runtime)
├── docker-compose.yml   app + Prometheus + Grafana + cAdvisor for local use
├── k8s/                 namespace, configmap, deployment, service, kustomization, kind config
│   └── monitoring/      Prometheus + Grafana running inside the cluster
├── monitoring/          Prometheus config/alerts and Grafana provisioning (compose)
├── scripts/             dashboard generator, image-tag helper
└── .github/workflows/   ci-cd.yml
```

## 3. Technology stack

| Concern | Tool |
|---|---|
| Frontend | React 18, TypeScript, Vite, Tailwind CSS |
| Backend | Python 3.12, FastAPI, `prometheus-client` |
| Tests | Vitest + Testing Library (frontend), pytest (backend) |
| Lint | ESLint (frontend), Ruff (backend) |
| Containers | Docker, Docker Compose |
| Orchestration | Kubernetes (kind locally), Kustomize |
| CI/CD | GitHub Actions, GitHub Container Registry (GHCR) |
| Monitoring | Prometheus, Grafana, cAdvisor |

## 4. Local development (no Docker)

Requirements: Node 20+, Python 3.11+.

```bash
# terminal 1 - backend
cd backend
python -m venv .venv && source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
uvicorn app.main:app --reload --port 8000

# terminal 2 - frontend (proxies /api, /health, /metrics to :8000)
cd frontend
npm ci
npm run dev                                             # http://localhost:5173
```

Run the checks:

```bash
cd frontend && npm run lint && npm test && npm run build
cd backend  && ruff check . && pytest -v
```

## 5. Docker

```bash
docker build -t focusflow:local .
docker run --rm -p 8000:8000 focusflow:local            # http://localhost:8000
```

Why the Dockerfile looks the way it does:

| Choice | Reason |
|---|---|
| Multi-stage build | Node and its ~300 packages exist only in the build stage; the final image is Python only. |
| `COPY package*.json` before the source | Docker caches the `npm ci` layer until dependencies actually change. |
| Same for `requirements.txt` | Same caching benefit for `pip install`. |
| Non-root user (uid 10001) | A compromised app cannot act as root in the container. |
| `HEALTHCHECK` | Docker marks the container `healthy` / `unhealthy`. |
| `exec uvicorn` in `CMD` | Makes uvicorn PID 1 so it receives SIGTERM and shuts down gracefully. |

### Docker Compose (app + monitoring)

```bash
cp .env.example .env            # change host ports here if they clash
docker compose up --build -d
docker compose ps
```

| Service | URL |
|---|---|
| App | http://localhost:8000 |
| Prometheus | http://localhost:9090 |
| Grafana | http://localhost:3000 (admin / admin) |
| cAdvisor | http://localhost:8080 |

Stop with `docker compose down` (add `-v` to delete stored metrics).

## 6. Kubernetes (kind)

```bash
# 1. create a local cluster (maps host ports 8088, 9092, 3002 to the cluster)
kind create cluster --name focusflow --config k8s/kind-config.yaml

# 2. build and load the image into the cluster
docker build -t focusflow:local .
kind load docker-image focusflow:local --name focusflow

# 3. deploy the app
kubectl apply -k k8s
kubectl -n focusflow rollout status deploy/focusflow
kubectl -n focusflow get all

# 4. open it
#    http://localhost:8088
```

What each manifest does:

| File | Purpose |
|---|---|
| `namespace.yaml` | Isolates everything in a `focusflow` namespace. |
| `configmap.yaml` | Configuration (`APP_ENV`, `LOG_LEVEL`, `PORT`) kept out of the image and injected as env vars. |
| `deployment.yaml` | 3 replicas, rolling updates with zero unavailable pods, CPU/memory requests and limits, liveness + readiness probes on `/health`, non-root security context. |
| `service.yaml` | Stable address and load balancing across ready pods (NodePort 30080). |
| `kustomization.yaml` | Lists the files and is the single place where the image tag is set. |

**Self-healing.** The *liveness probe* restarts a container whose `/health` stops answering.
The *readiness probe* keeps a pod out of the Service until it is ready.
The *Deployment* recreates any pod that is deleted or whose node fails.

Try it:

```bash
kubectl -n focusflow delete pod <pod-name>              # a replacement appears immediately
kubectl -n focusflow exec <pod-name> -- python -c "import os,signal; os.kill(1, signal.SIGTERM)"
kubectl -n focusflow get pods                           # RESTARTS becomes 1
```

(`exec` runs a *new* process, so you must signal PID 1 - the app itself - to crash the container.)

## 7. Monitoring with Prometheus and Grafana

### What the app exposes at `/metrics`

| Metric | Meaning |
|---|---|
| `http_requests_total{method,path,status}` | Request count (error rate is derived from `status=~"5.."`) |
| `http_request_duration_seconds_bucket` | Latency histogram (p50/p95/p99) |
| `focusflow_uptime_seconds` | Application uptime |
| `focusflow_pomodoros_completed_total` | Business metric: finished focus sessions |
| `process_cpu_seconds_total`, `process_resident_memory_bytes` | App process CPU / memory |
| `up` (added by Prometheus) | Whether the scrape succeeded = health |

Container CPU and memory also come from **cAdvisor** (standalone in Compose; the kubelet's built-in one in Kubernetes).

### In Docker Compose
Already started by `docker compose up`. Prometheus targets: `/targets`. Grafana auto-loads the **FocusFlow Overview** dashboard.

### In Kubernetes

```bash
kubectl apply -k k8s/monitoring
kubectl -n monitoring get pods
```

| Service | URL |
|---|---|
| Prometheus | http://localhost:9092 |
| Grafana | http://localhost:3002 (admin / admin) |

Prometheus finds the app pods automatically: the Deployment's pod template carries the annotations
`prometheus.io/scrape: "true"`, `port` and `path`, and the scrape job keeps only pods with them.
Scale the Deployment and new pods appear as targets by themselves.

### Dashboard panels
App health (UP/DOWN) · uptime · total requests · error rate · pomodoros completed · replicas up ·
request rate by path · requests by status · latency p50/p95/p99 · error-rate over time · CPU · memory.
The dashboard JSON is generated by `python scripts/gen_dashboard.py` (single source for both Compose and Kubernetes).

> **Docker Desktop note:** standalone cAdvisor cannot label containers on Docker Desktop's containerd image store,
> so on Compose the CPU/memory panels use the app's own process metrics. In Kubernetes the cAdvisor series works.

## 8. CI/CD pipeline (`.github/workflows/ci-cd.yml`)

| Job | Runs on | What it proves |
|---|---|---|
| `frontend` | every push / PR | ESLint passes, 35 unit tests pass, the production build succeeds |
| `backend` | every push / PR | Ruff passes, API tests pass |
| `docker` | every push / PR | The image builds, starts, and answers `/health`, `/metrics`, `/` |
| `k8s-validate` | every push / PR | The manifests are valid Kubernetes objects (kubeconform) |
| `k8s-e2e` | every push / PR | The image really deploys to a throw-away kind cluster and passes its readiness probes |
| `publish` | push to `main` | Pushes `ghcr.io/<owner>/focusflow:sha-<commit>` and `:latest` |
| `deploy` | push to `main` | Sets the new tag and applies the manifests to your cluster |

### Configuration (no secrets in code)

| Name | Where | Purpose |
|---|---|---|
| `GITHUB_TOKEN` | automatic | Logs in to GHCR to push the image (job has `packages: write`) |
| `KUBE_CONFIG` | repo secret (optional) | Base64 kubeconfig of the target cluster. If absent, `deploy` publishes but skips the cluster step. |
| `production` | GitHub environment | Lets you add approval rules before deploys |

Create `KUBE_CONFIG` with: `base64 -w0 ~/.kube/config` (PowerShell: `[Convert]::ToBase64String([IO.File]::ReadAllBytes("$HOME\.kube\config"))`).
A cluster on your laptop is not reachable from GitHub's runners, so `KUBE_CONFIG` needs a cluster with a public API endpoint
(or a self-hosted runner). That is why `k8s-e2e` exists: it proves the deployment works on every push without needing one.

## 9. How code moves from GitHub to the running app

1. **Push.** You commit and push to GitHub. A pull request or any branch triggers CI; `main` triggers CI **and** CD.
2. **Test.** GitHub starts clean Ubuntu runners. They install dependencies, lint, run the unit/API tests and build the frontend.
3. **Package.** The `Dockerfile` turns the code into one image. It is started and smoke-tested.
4. **Validate.** The Kubernetes manifests are schema-checked and then applied to a temporary kind cluster; the job waits for the readiness probes.
5. **Publish** (main only). The image is pushed to GHCR tagged with the commit SHA (an immutable version) and `latest`.
6. **Deploy** (main only). The pipeline writes the new tag into `k8s/kustomization.yaml` and runs `kubectl apply -k k8s`.
   Kubernetes performs a **rolling update**: it starts a new pod, waits until its readiness probe passes, then retires an old one, so users see no downtime.
7. **Run.** The Service load-balances across the 3 pods.
8. **Observe.** Prometheus scrapes `/metrics` from every pod every 5 seconds; Grafana charts it. If a pod dies, `up` drops and the dashboard shows it.

## 10. Testing summary

| Area | Tests |
|---|---|
| Timer logic | defaults, start/pause/resume/reset, session flow, long-break cycle, auto-start, skip, settings validation, formatting |
| Tasks | add, trim/blank, unique ids, toggle, delete, clear completed |
| Stats | totals, today's numbers, 7-day buckets |
| UI | renders, controls, add/complete/delete task, persistence, tab switching |
| API | `/health`, `/metrics` format, counters, validation (422), error counting |
| Docker | CI builds the image and smoke-tests the running container |
| Kubernetes | CI schema-validates the manifests and deploys them to kind |

## 11. Demonstration script

1. Show the repo and the green Actions run.
2. Make a small UI change (e.g. the footer text), push to `main`, watch the pipeline.
3. Show the new package tag in GHCR.
4. `kubectl -n focusflow get pods` - 3 replicas; delete one and watch it return.
5. Open the app, run a 1-minute focus session (Settings → Focus = 1).
6. Open Grafana: requests, latency and the pomodoro counter move.
7. Stop the app (`docker stop focusflow-app` or scale to 0) and show the health tile go red.

## 12. Screenshots

Stored in `docs/screenshots/`; see `docs/SCREENSHOTS.md` for the list.

## 13. Troubleshooting

| Symptom | Fix |
|---|---|
| `port is already allocated` | Change the port in `.env` and run `docker compose up -d` again |
| Pods `ErrImagePull` / `ImagePullBackOff` locally | Run `kind load docker-image focusflow:local --name focusflow` |
| Grafana panels empty | Set the time range to *Last 5 minutes* and generate some traffic |
| `kubectl` talks to the wrong cluster | `kubectl config use-context kind-focusflow` |
| `deploy` job skips the cluster steps | Add the `KUBE_CONFIG` secret (see §8) |
