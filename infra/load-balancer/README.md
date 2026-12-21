# BriefReady Self-Hosted Nginx Load Balancer

## Overview
Provides least-connections load balancing (`least_conn`), automatic failover on upstream `502/503/504`, `X-Request-Id` correlation, `X-Real-IP` / `X-Forwarded-For` propagation for the distributed Upstash rate limiter, and an isolated `/lb-health` readiness probe.

## Usage
```bash
docker compose -f infra/load-balancer/docker-compose.yml up --build
./infra/load-balancer/healthcheck.sh http://127.0.0.1:8080/api/health
```
