#!/usr/bin/env bash
# Apply browser upload CORS to the Kalvettu media bucket.
# Requires: aws CLI logged in (aws login / aws sso login).
set -euo pipefail

BUCKET="${S3_BUCKET_NAME:-kalvettu-media-prod}"
REGION="${AWS_REGION:-ap-southeast-2}"
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"

echo "Putting CORS on s3://${BUCKET} (${REGION})…"
aws s3api put-bucket-cors \
  --bucket "$BUCKET" \
  --region "$REGION" \
  --cors-configuration "file://${SCRIPT_DIR}/s3-cors.json"

echo "Current CORS:"
aws s3api get-bucket-cors --bucket "$BUCKET" --region "$REGION"
echo "Done. Retry the event photo upload from http://localhost:3020."
