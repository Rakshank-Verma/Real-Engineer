export default {
  id: "tls-https",
  number: 6,
  title: "TLS and HTTPS",
  short: "TLS & HTTPS",
  summary:
    "How the padlock actually works. Combine symmetric and asymmetric cryptography, verify identity through certificate chains, walk the TLS 1.2 and 1.3 handshakes round trip by round trip, and decide where to terminate TLS and when to use mutual TLS between services.",
  minutes: 18,
  objectives: [
    "Explain what TLS guarantees: confidentiality, integrity and authentication",
    "Describe how key exchange, forward secrecy and symmetric encryption fit together",
    "Validate a certificate chain and explain PKI, revocation, CT logs and automated renewal",
    "Compare TLS 1.2, TLS 1.3 and 0-RTT, and design TLS termination and mTLS in a system",
  ],
  walkthrough: {
    title: "A TLS 1.3 handshake",
    diagram: {
      width: 900,
      height: 390,
      nodes: [
        { id: "client", label: "Client", sub: "trusts ~150 root CAs", kind: "client", x: 110, y: 200,
          info: "The OS or browser ships a root store: the certificate authorities it trusts by default." },
        { id: "server", label: "Server", sub: "cert + private key", kind: "server", x: 760, y: 200,
          info: "Holds a certificate for its hostname, signed by an intermediate CA, and the matching private key, which never leaves the server (or its HSM)." },
        { id: "ca", label: "Certificate authority", sub: "root → intermediate", kind: "lock", x: 430, y: 60, w: 190,
          info: "Signed the server's certificate after verifying the server controls the domain. Clients trust it because its root is in their store." },
        { id: "app", label: "Encrypted app data", sub: "AES-GCM / ChaCha20", kind: "service", x: 430, y: 330, w: 190,
          info: "After the handshake, both sides derive the same symmetric session keys and use fast authenticated encryption for all data." },
      ],
      edges: [
        ["client", "server", { label: "TCP (or QUIC)" }],
        ["ca", "server", { dashed: true, label: "signed cert" }],
        ["client", "ca", { dashed: true, label: "verify chain" }],
        ["client", "app"],
        ["app", "server"],
      ],
      steps: [
        { title: "ClientHello with a key share", text: "The client sends supported versions and cipher suites, the server name (SNI), protocols it speaks (ALPN, e.g. h2), and an ephemeral Diffie-Hellman public key: a guess at the key exchange the server will pick.", add: ["client", "server"], focus: ["client"], flows: ["client>server"] },
        { title: "ServerHello, certificate, Finished", text: "The server picks parameters, sends its own key share, and (now already encrypted with handshake keys) its certificate chain, a signature proving it holds the private key, and a Finished message.", add: ["ca"], focus: ["server"], flows: ["server>client"] },
        { title: "Verify the chain", text: "The client checks the hostname matches the certificate, that it's within its validity dates, and that each signature chains up to a trusted root CA.", focus: ["client", "ca"], flows: ["client>ca"] },
        { title: "Client Finished: one round trip", text: "Both sides derived the same secret from the Diffie-Hellman exchange. The client sends Finished, and can send its HTTP request in the same flight.", add: ["app"], focus: ["client", "server"], flows: ["client>server"] },
        { title: "Encrypted application data", text: "All further traffic uses symmetric authenticated encryption with keys only these two parties know. Because the DH keys were ephemeral, stealing the server's private key later can't decrypt this session (forward secrecy).", focus: ["app"], flows: [["client>app"], ["app>server"]] },
      ],
    },
  },
  sections: [
    {
      id: "goals",
      title: "What TLS gives you",
      kicker: "Three guarantees",
      blocks: [
        { type: "p", text: "**TLS** (Transport Layer Security, the successor to SSL) secures a byte stream between two parties. **HTTPS** is simply HTTP sent over TLS. It provides three guarantees:" },
        { type: "terms", items: [
          { term: "Confidentiality", def: "Eavesdroppers on the Wi-Fi, ISP or any router see only ciphertext (though they can still see the IP addresses, the timing and size of traffic, and, without ECH, the hostname in SNI)." },
          { term: "Integrity", def: "Any modification in transit is detected, because every record carries an authentication tag." },
          { term: "Authentication", def: "The client knows it's talking to the real `bank.example`, not an impostor, because the server proves it holds the private key for a certificate a trusted CA issued for that name." },
        ] },
      ],
    },
    {
      id: "crypto",
      title: "The cryptography, briefly",
      kicker: "Symmetric, asymmetric and key exchange",
      blocks: [
        { type: "compare", columns: [
          { title: "Symmetric encryption", tone: "blue", points: ["One shared key encrypts and decrypts", "Very fast: gigabytes per second with hardware AES", "AES-GCM, ChaCha20-Poly1305", "Problem: how do both sides get the key?"] },
          { title: "Asymmetric cryptography", tone: "violet", points: ["Public/private key pairs", "Slow: used only during the handshake", "Signatures (RSA, ECDSA, Ed25519) prove identity", "Key exchange (ECDHE) agrees a shared secret over an open channel"] },
        ] },
        { type: "p", text: "TLS uses each for what it's good at. During the handshake, **ephemeral elliptic-curve Diffie-Hellman (ECDHE)** lets both sides agree on a secret without ever sending it. The server **signs** the handshake with its certificate's private key to prove it's genuine. Then both sides derive symmetric session keys and switch to fast **AEAD** encryption (authenticated encryption, which covers both confidentiality and integrity)." },
        { type: "insight", tone: "tip", text: "**Forward secrecy:** because the Diffie-Hellman keys are thrown away after each session, someone who records traffic today and steals the server's private key next year still can't decrypt it. Old TLS setups that used RSA key exchange lacked this, which is one reason TLS 1.3 removed RSA key exchange entirely." },
      ],
    },
    {
      id: "certificates",
      title: "Certificates and the chain of trust",
      kicker: "PKI",
      blocks: [
        { type: "p", text: "A **certificate** (X.509) binds a public key to names (in the Subject Alternative Name field, such as `example.com` and `*.example.com`), with validity dates, and a signature from the issuer. Clients trust a small set of **root CAs** shipped with the OS or browser. Roots sign **intermediate CAs**, which sign server certificates, so the root's key can stay offline." },
        { type: "steps", items: [
          { title: "Name check", text: "Does the hostname the client requested match one of the certificate's SAN entries?" },
          { title: "Validity", text: "Is the current time within notBefore and notAfter?" },
          { title: "Chain", text: "Does each signature verify up to a root in the trust store? The server must send its intermediates; a missing intermediate is a common misconfiguration that works in some browsers and fails in others." },
          { title: "Revocation", text: "Has the certificate been revoked? Checked via OCSP (ideally **stapled** by the server into the handshake) or CRLs; in practice browsers rely on short lifetimes and their own revocation lists." },
        ] },
        { type: "list", items: [
          "**Certificate Transparency (CT):** every publicly trusted certificate must be logged in public append-only logs, so mis-issued certificates for your domain can be spotted.",
          "**ACME / Let's Encrypt:** free, automated certificates with short lifetimes (90 days, heading shorter). The CA verifies control of the domain via an HTTP or DNS challenge.",
          "**Expiry outages:** forgotten manual renewals have taken down major services. Automate renewal and alert well before expiry.",
          "**Private CAs** issue internal certificates for service-to-service mTLS; a service mesh can rotate them every few hours automatically.",
        ] },
      ],
    },
    {
      id: "handshakes",
      title: "TLS 1.2 vs TLS 1.3",
      kicker: "Round trips are the cost",
      blocks: [
        { type: "p", text: "TLS runs after the TCP handshake, so on a new HTTPS connection the round trips add up. TLS 1.3 (2018) cut the handshake from two round trips to one by having the client guess the key exchange and send its key share immediately." },
        { type: "table", head: ["Setup", "Round trips before the request is sent", "At 100 ms RTT"], rows: [
          ["TCP + TLS 1.2", "1 (TCP) + 2 (TLS) = 3", "≈ 300 ms"],
          ["TCP + TLS 1.3", "1 + 1 = 2", "≈ 200 ms"],
          ["TCP + TLS 1.3 resumed with 0-RTT", "1 (data rides with the TLS hello)", "≈ 100 ms"],
          ["QUIC (HTTP/3) new connection", "1 (transport and TLS combined)", "≈ 100 ms"],
          ["QUIC with 0-RTT resumption", "0 (request in the first packet)", "≈ 0 ms extra"],
        ] },
        { type: "widget", name: "HandshakeRttSim" },
        { type: "list", items: [
          "**TLS 1.3 removed weak options:** RSA key exchange, CBC-mode ciphers, SHA-1, compression and renegotiation. Every handshake has forward secrecy.",
          "**Cipher suites** in TLS 1.3 name only the AEAD and hash, e.g. `TLS_AES_128_GCM_SHA256`; key exchange and signatures are negotiated separately.",
          "**Session resumption:** a returning client presents a ticket from a previous session, skipping certificate verification.",
        ] },
        { type: "insight", tone: "warn", text: "**0-RTT data can be replayed.** An attacker can capture the first flight and resend it, so the server may process it twice. Only allow 0-RTT for idempotent requests (like a GET), never for \"transfer money\"." },
      ],
    },
    {
      id: "extensions",
      title: "SNI, ALPN and HSTS",
      kicker: "Handshake extensions you'll meet",
      blocks: [
        { type: "terms", items: [
          { term: "SNI (Server Name Indication)", def: "The client names the host it wants in the ClientHello, so one IP address can serve many certificates. It's visible in plaintext; **Encrypted Client Hello (ECH)** hides it." },
          { term: "ALPN", def: "Negotiates the application protocol inside the handshake (`h2` or `http/1.1`), so HTTP/2 needs no extra round trip." },
          { term: "HSTS", def: "`Strict-Transport-Security` tells browsers to use HTTPS only for this domain for a period, preventing downgrade to HTTP. Preload lists bake it into browsers." },
          { term: "Certificate pinning", def: "An app accepts only specific keys. It defends against rogue CAs but risks bricking clients when keys rotate; mostly limited to mobile apps now." },
        ] },
      ],
    },
    {
      id: "termination",
      title: "TLS in a system design",
      kicker: "Where to terminate, and mTLS",
      blocks: [
        { type: "table", head: ["Pattern", "How it works", "Trade-offs"], rows: [
          ["Terminate at the load balancer", "LB decrypts; plain HTTP to backends on a private network", "+ Simple, central cert management, L7 routing possible. - Traffic inside the network is unencrypted"],
          ["Terminate and re-encrypt", "LB decrypts, inspects and routes, then opens new TLS to backends", "+ L7 features and encryption everywhere. - Double crypto cost, internal certs to manage"],
          ["TLS passthrough", "L4 LB forwards encrypted bytes; backends terminate", "+ End-to-end encryption, LB never sees keys. - No L7 routing, no header inspection"],
          ["Edge termination at a CDN", "CDN terminates near the user, then connects to origin", "+ Handshakes happen close to the user (low RTT). - The CDN sees plaintext"],
        ] },
        { type: "h3", text: "Mutual TLS between services" },
        { type: "p", text: "In normal TLS only the server shows a certificate. In **mTLS**, the client presents one too, so both ends are authenticated. It's the backbone of **zero-trust** networking: services trust identities, not network locations, so an attacker inside the network can't simply call internal APIs. Service meshes (Istio, Linkerd) issue each workload a short-lived certificate and do mTLS transparently in a sidecar or node proxy." },
        { type: "insight", tone: "interview", text: "Sample answer: \"Public traffic terminates TLS at the CDN and edge load balancers with automatically renewed certificates. Inside, services use mTLS through the mesh so every call is encrypted and authenticated by workload identity, which also gives us per-service authorisation policies.\"" },
        { type: "insight", tone: "tip", text: "Is TLS slow? The symmetric encryption is nearly free on modern CPUs with AES instructions. The real costs are the **handshake round trips** and the **asymmetric operations** during the handshake. Connection reuse, session resumption and TLS 1.3 make HTTPS practically as fast as HTTP." },
      ],
    },
  ],
  takeaways: [
    "TLS provides confidentiality, integrity and authentication; HTTPS is HTTP over TLS.",
    "Asymmetric crypto (ECDHE key exchange, certificate signatures) sets up the session; fast symmetric AEAD encrypts the data.",
    "Ephemeral key exchange gives forward secrecy: a later key compromise can't decrypt recorded sessions.",
    "Certificates chain from a server cert through intermediates to a trusted root; check name, dates, chain and revocation. Automate renewal.",
    "TLS 1.3 needs 1 RTT (TLS 1.2 needs 2); QUIC combines it with transport setup; 0-RTT is fast but replayable.",
    "Choose termination deliberately (edge, re-encrypt or passthrough) and use mTLS for zero-trust service-to-service traffic.",
  ],
  quiz: [
    {
      q: "Why doesn't TLS encrypt all data with the server's public key?",
      options: ["Public keys can't encrypt", "Asymmetric crypto is far slower, so it's used only to set up symmetric session keys", "It would break HTTP/2", "Public keys expire too quickly"],
      answer: 1,
      why: "Asymmetric operations are expensive; symmetric AEAD ciphers handle bulk data efficiently.",
    },
    {
      q: "What does forward secrecy protect against?",
      options: ["Man-in-the-middle attacks during the handshake", "Decrypting previously recorded sessions after the server's private key is stolen", "Expired certificates", "DNS spoofing"],
      answer: 1,
      why: "Ephemeral Diffie-Hellman keys are discarded after the session, so the long-term key alone can't recover past session keys.",
    },
    {
      q: "A site works in desktop Chrome but fails on some Android devices with a certificate error. What's a likely cause?",
      options: ["Wrong DNS TTL", "The server isn't sending its intermediate certificate, so the chain can't be built everywhere", "HTTP/3 is disabled", "The cipher is too strong"],
      answer: 1,
      why: "Some clients can fetch or cache missing intermediates; others can't, so they fail to build a chain to a trusted root.",
    },
    {
      q: "How many round trips does a new HTTPS connection with TCP and TLS 1.3 need before the request can be sent?",
      options: ["1", "2", "3", "4"],
      answer: 1,
      why: "One for the TCP handshake and one for TLS 1.3.",
    },
    {
      q: "Why must 0-RTT data be limited to idempotent requests?",
      options: ["It's not encrypted", "It can be replayed by an attacker, so the server might process it twice", "It's limited to 100 bytes", "It skips certificate validation"],
      answer: 1,
      why: "0-RTT early data lacks replay protection from a fresh server contribution.",
    },
    {
      q: "What does SNI enable?",
      options: ["Encrypting DNS", "One IP address serving many hostnames with different certificates", "Negotiating HTTP/2", "Client certificates"],
      answer: 1,
      why: "The client names the host in the ClientHello so the server can choose the right certificate.",
    },
    {
      q: "You need path-based L7 routing at the load balancer AND encryption all the way to the backends. Which pattern fits?",
      options: ["TLS passthrough", "Terminate at the LB and re-encrypt to the backends", "Plain HTTP everywhere", "Terminate only at the backends"],
      answer: 1,
      why: "The LB must decrypt to read paths, then opens a new TLS connection so internal hops are still encrypted.",
    },
    {
      q: "What distinguishes mTLS from ordinary TLS?",
      options: ["It uses UDP", "Both client and server present certificates, so both are authenticated", "It doesn't use certificates", "It skips the handshake"],
      answer: 1,
      why: "Mutual TLS authenticates the client too, which is the basis of zero-trust service identity.",
    },
  ],
};
