#!/usr/bin/env bash
# Run inside the authorized AWS operations container with a read-only release directory.
set -euo pipefail
export AWS_DEFAULT_REGION=us-east-1 AWS_REGION=us-east-1 AWS_PAGER=""
test -s app.zip
test -d public/_nuxt
info=$(aws cloudformation describe-stacks --stack-name gmt-guru --query 'Stacks[0]' --output json)
jq -e '.StackStatus=="CREATE_COMPLETE" or .StackStatus=="UPDATE_COMPLETE"' <<< "$info" >/dev/null
output() { jq -er --arg key "$1" '.Outputs[] | select(.OutputKey==$key) | .OutputValue' <<< "$info"; }
bucket=$(output StaticBucket)
market=$(output MarketBucket)
cdn=$(output DistributionId)
zone=$(output HostedZoneId)
[[ "$bucket" == gmt-guru-staticsite-* && "$market" == gmt-guru-marketdata-* ]]
[[ "$(output WebFunction)" == gmt-guru-web && "$(output RefreshFunction)" == gmt-guru-refresh ]]
aws pricing-plan-manager list-subscriptions --output json | jq -e --arg dist ":distribution/$cdn" --arg zone ":hostedzone/$zone" '
  any(.subscriptionSummaries[]; .status=="ACTIVE" and (.currentPlanTier // .planTier)=="FREE" and .scheduledChange==null and
    any(.resourceArns[]; endswith($dist)) and any(.resourceArns[]; endswith($zone)) and
    any(.resourceArns[]; contains(":global/webacl/")))' >/dev/null
for record in series snapshot price-history; do
  aws s3api head-object --bucket "$market" --key "market/$record.json" --query ContentLength --output text | grep -Eq '^[1-9][0-9]+$'
done
echo 'Stack, Free subscription, hosted zone, WAF and market store verified'
# Keep prior hashed assets available for open browser tabs and rollbacks.
aws s3 cp public/ "s3://$bucket/" --recursive --exclude '_nuxt/*' --cache-control 'public, max-age=3600' --only-show-errors
aws s3 cp public/_nuxt/ "s3://$bucket/_nuxt/" --recursive --cache-control 'public, max-age=31536000, immutable' --only-show-errors
for fn in "$(output WebFunction)" "$(output RefreshFunction)"; do
  aws lambda update-function-code --function-name "$fn" --zip-file fileb://app.zip --query '[FunctionName,CodeSize]' --output text
  # This waiter reads configuration only. The v2 waiter also requests the code URL.
  aws lambda wait function-updated --function-name "$fn"
done
invalidation=$(aws cloudfront create-invalidation --distribution-id "$cdn" --paths '/*' --query Invalidation.Id --output text)
aws cloudfront wait invalidation-completed --distribution-id "$cdn" --id "$invalidation"
echo "Published to $(output DistributionDomain)"
