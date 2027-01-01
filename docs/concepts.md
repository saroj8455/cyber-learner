# Security concepts

A quick reference to the ideas in the lessons.

## Ground rules

- **Confidentiality, integrity, availability**: only the right people can read it, it stays correct, and it is there when needed.
- **Threat model**: what is worth protecting, from whom, and how they would get in.
- **Attack surface**: every place an attacker could try.
- **Defence in depth**: independent layers, so one failure is not the end.
- **Least privilege**: give only the access a job needs.

## Ciphers and keys

- **Symmetric encryption** (AES): one shared key locks and unlocks. Fast, but both sides need the key first.
- **Public-key encryption** (RSA): lock with the public key, unlock with the private one.
- **Key exchange** (Diffie–Hellman): two sides reach the same secret over an open line.
- **Digital signature**: made with a private key, checked with the public one. Shows who signed and that nothing changed.
- **Hash** (SHA-256): a fixed-length fingerprint that cannot be reversed.
- **Kerckhoffs's principle**: a system should stay safe even if everything but the key is known.

## The web

- **TLS / HTTPS**: key exchange, identity check, then fast symmetric encryption.
- **Certificate authority**: an organisation browsers trust to confirm who controls a domain.
- **Certificate transparency**: public logs that expose wrongly issued certificates.

## Requests, cookies and sessions

- **Host header attack**: the app builds links from a name the visitor chose.
- **X-Forwarded-For**: a claim by the sender, unless your own proxy wrote it.
- **Session hijacking**: using someone's session cookie instead of their password.
- **Session fixation**: planting a known cookie before the victim signs in.
- **HttpOnly, Secure, SameSite**: cookie flags against scripts, plain http and other sites.
- **CSRF**: another site makes your browser send a request with your cookie.
- **CORS**: headers that let other sites read answers. They loosen protection; they are not a firewall.
- **Request smuggling**: two servers disagree where a request ends.
- **HSTS**: tells browsers to use https only.
- **Wireshark**: shows traffic that reaches your computer. It listens; it does not change anything.

## Identity

- **Salt**: a random value per password, so equal passwords give different hashes.
- **Slow hash** (Argon2, bcrypt): makes mass guessing expensive.
- **Factors**: something you know, have or are. Two-factor means two different kinds.
- **Passkey**: a key pair tied to one site's address, so a lookalike page gets nothing.

## Attacks

- **Phishing**: tricking a person into giving access.
- **Injection**: data treated as instructions. Parameterised queries fix the SQL kind.
- **Ransomware**: encrypts your files for money. Offline, tested backups are the way back.

## Linux

- **Permissions**: read, write and run, set for owner, group and everyone else. Avoid 777.
- **sudo**: run one command as root, on the record. Allowing an editor or interpreter gives away full root.
- **Listening address**: 127.0.0.1 is this machine only; 0.0.0.0 is every network.
- **Strict mode** (`set -euo pipefail`): makes Bash stop on most errors instead of carrying on.
- **SUID**: a program that runs with its owner's power, whoever starts it.

## Virtual machines and containers

- **Hypervisor**: the software that keeps VMs apart. A **VM escape** breaks out of a guest into it.
- **Privilege escalation**: going from a weak account to a powerful one.
- **SSRF**: making a server send requests for you, for example to the cloud metadata address.
- **Container**: processes with a restricted view that share the host's kernel.
- **Docker socket**: whoever can use it effectively has root on the host.
- **Segmentation**: splitting a network so that one lost machine stays one.
- **SBOM**: a list of every component in a build.

## Detection and response

- **Triage order**: save what vanishes first: memory, processes, connections, then disk.
- **Containment**: isolate the machine, and keep the evidence.
- **Persistence**: ways an intruder survives a restart or clean-up.
- **File integrity baseline**: hashes recorded while healthy, for comparing later.
- **Blameless review**: ask how the system allowed it, not who to punish.

## The frontier

- **Blockchain**: blocks linked by hashes, with agreement reached without a central owner.
- **Industrial control systems**: computers that move machinery, often without checking who gives orders.
- **Prompt injection**: hidden text that hijacks an AI assistant. Limit what the assistant may do.
- **Post-quantum cryptography** (ML-KEM): runs on ordinary computers and is designed to resist quantum ones.
- **Collect now, decrypt later**: recorded traffic may be opened in future, which is why the move has begun.
