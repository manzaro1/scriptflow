#!/bin/bash
# ScriptFlow async job worker - consumes NATS storyboard jobs
cd /home/workspace/scriptflow/api
exec bun run worker/index.ts
