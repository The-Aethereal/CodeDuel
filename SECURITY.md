# Security policy

CodeDuel runs code written by strangers, so reports about the judge's sandbox are especially welcome, as
are ways to see an opponent's code, read a hidden test or change a rating.

## Reporting

Please do not open a public issue. Use **Report a vulnerability** on the repository's
[Security tab](https://github.com/The-Aethereal/CodeDuel/security) if it is offered, or write to the address
on [my GitHub profile](https://github.com/The-Aethereal). Include the steps to reproduce it and, for the
sandbox, the program you submitted.

Test against your own copy, not the demo site: `SITE_ADDRESS=:80 SITE_URL=http://localhost
./deploy/deploy.sh --seed` starts the whole production stack on your computer.

## Supported versions

Only the latest release gets fixes.

## How submitted code is contained

See the sandbox section of [ARCHITECTURE.md](ARCHITECTURE.md) and "Hardening the judge" in
[deploy/README.md](deploy/README.md#hardening-the-judge).
