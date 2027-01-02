# GMT Guru on AWS

The `gmt-guru` CloudFormation stack runs in `us-east-1`. The initial AWS migration was based on the previously live Git revision `a841b693d14dbc098e49a5e981474b99aa5acf46`. The bundle includes source, a patch against that revision, the Lambda archive, static files and operating scripts. The database and credentials stay outside the release.

## Traffic and cost

- [gmt.guru](https://gmt.guru/) and www use IPv4 and IPv6 aliases in Route 53. Spaceship manages registration and renewals. The www redirect preserves shared calculator inputs. Keep the Google verification CNAME, the four CAA authorizations and both ACM validation CNAMEs in the stack.
- CloudFront serves hashed JavaScript, styles, fonts and site files from a private S3 bucket. A second private, versioned bucket stores market readings. The Free subscription includes the distribution, the WAF and the Route 53 zone. Verify that all three remain attached. The site-wide WAF limit is 600 requests per IP over five minutes.
- CloudFront caches API responses and the sitemap according to origin headers. HTML goes to the read-only `gmt-guru-web` Lambda on each request so shared links render with their exact inputs. The origin requires signed requests. Direct unsigned access returns 403. The public API blocks the cron path. Google Analytics remains enabled.
- Each CloudFront Free plan has a $0 monthly plan fee. Lambda execution, S3 requests, storage outside credits, logs and registration can incur separate costs. This site does not require an EC2 instance, a Redis subscription, a NAT gateway or API Gateway. See [CloudFront pricing](https://aws.amazon.com/cloudfront/pricing/).

## Market data

EventBridge invokes `gmt-guru-refresh` at **04:00 UTC** every day. The worker uses the same build as the web function, has no public endpoint and alone can write market records. It saves a snapshot, payout history and price history and announces changed sitemap URLs to IndexNow. A repeat run replaces the applicable dates. Check CloudWatch logs under `/aws/lambda/gmt-guru-refresh` and compare the latest entries in [payout history](https://gmt.guru/api/market/history) and [catalog prices](https://gmt.guru/api/market/prices). The public API may cache the latter two responses for one hour.

In the stack, `EnableDaily=true` turns on the production worker and `EnableIpLimit=true` enables the firewall rule. With `EnableDaily=false`, the schedule is disabled, the worker can only write to the separate `probe/` prefix, and IndexNow submissions are disabled. The web function always reads `market/`.

The initial import copied 81 documents. It includes 77 unmodified daily readings, the payout series, the current snapshot, the price history with 24 days and the last IndexNow submission state. The original gzip JSON export is in the private market bucket under `migration/export-1798846023302.json.gz`. It contains market data only. No login details are needed to use this application beyond the Lambda execution roles.

## GitHub Actions

[Production deploy](https://github.com/sergeevpasha/gmt-calculator/actions/workflows/production-deploy.yml) tests and builds pull requests to `master`. A push or merge to `master` also publishes the tested build to AWS and checks the live site. To redeploy the current version, select **Run workflow** on `master`. To roll back through Git, revert the change on `master`. An older run cannot publish over a newer commit.

Both jobs use GitHub-hosted Ubuntu ARM64 runners. The build runs inside Docker, without AWS access. A separate job downloads this run's release, obtains temporary credentials using GitHub OIDC, runs `publish.sh` and checks the live site. Production releases run one at a time. A failed live check needs investigation because the files may already be live.

### Deployment permissions

Keep the GitHub environment named `Production` restricted to the `master` branch. Set its `DEPLOY_ROLE_ARN` variable to the `DeployRoleArn` output of the `gmt-guru-github-deploy` CloudFormation stack in `us-east-1`. The stack uses `infra/aws/github-deploy.yml` and the existing GitHub OIDC provider in the AWS account. Pass the website stack's `StaticBucket`, `MarketBucket` and `DistributionId` outputs as parameters. Refresh these values if the resources are replaced. Review changes to either CloudFormation stack separately. The workflow only publishes application files and function code.

## Manual release

1. Use the repository Docker setup. From the root, run `bash infra/aws/build.sh`. This prints the path to a new release directory. The one-off container tests, checks lint without rewriting files and builds the application.
2. Mount the release directory read-only in the existing authorized AWS operations container. From that directory run `bash publish.sh`. The script checks the current stack, Free plan and market objects. It uploads assets first, keeps prior hashed files, updates the two functions and invalidates CloudFront.
3. From the release directory run `python3 check.py` on a computer with curl. Before DNS changes, use `python3 check.py d1g71vtxhghsqu.cloudfront.net` to test CloudFront with the normal TLS hostname. The checks cover the live data and sales feeds, history, all sitemap pages, shared inputs, redirects and uploaded files. The shared test link is [a 48 TH miner](https://gmt.guru/?power=48&efficiency=15&discount=10).

For infrastructure changes, use `infra/aws/stack.yml`, keep the current parameters and review an UPDATE change set with `CAPABILITY_IAM`. The stack creates placeholder code during initial provisioning. After function recreation, publish the release before switching traffic. The protected market bucket must be restored before the publishing script will proceed.

## Recovery and retirement

To roll back code, use `bash publish.sh` in a previous known-good release and rerun the checks. Keep DNS in place. To recover data, pause the worker, inspect S3 object versions and restore matching known-good versions together. Current history is under `market/history/YYYY-MM-DD.json`. The summary files are `market/series.json`, `market/snapshot.json` and `market/price-history.json`. Older versions expire after 30 days. Check the restored dates before reactivating the worker.

During migration keep the previous DNS provider serving matching AWS records until nameserver caches have expired. The old GMT NS answers had a TTL of 86,400 seconds and the former direct website addresses had a TTL of 1,800 seconds. Before retirement, verify the authoritative registry, public resolvers, both HTTPS names and the daily job. Keep the source data store as a backup unless separately authorized to remove it.

```sh
aws cloudformation describe-stacks --stack-name gmt-guru --region us-east-1 \
  --query 'Stacks[0].Outputs'
dig +norecurse +noall +authority @v0n0.nic.guru gmt.guru NS
```
