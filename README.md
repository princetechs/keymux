# 🔑 KeyMux

**Lightweight multi-key API proxy for LLMs. Rotate keys, avoid rate limits, never go down.**

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Node.js](https://img.shields.io/badge/Node.js-18%2B-green)](https://nodejs.org/)
[![Docker](https://img.shields.io/badge/Docker-Ready-blue)](https://docker.com/)

KeyMux is a production-ready API proxy that intelligently rotates multiple API keys across LLM providers (OpenAI, Anthropic, Google Gemini) to eliminate rate limits and maximize uptime. Built with Node.js for minimal resource usage and maximum performance.

## ✨ Features

- **🔄 Smart Key Rotation**: Round-robin, least-used, failover, and cost-optimized strategies
- **🏥 Health Monitoring**: Automatic key disabling/recovery based on error rates and rate limits
- **⚡ OpenAI Compatible**: Drop-in replacement for existing OpenAI SDK integrations
- **🪶 Lightweight**: <50MB Docker image, minimal dependencies, fast startup
- **📊 Built-in Dashboard**: Real-time monitoring with key status and usage metrics
- **🔧 Zero-Config**: Works out of the box with environment variables
- **🐳 Docker Ready**: One-command deployment with docker-compose

## 🚀 Quick Start

### Install & Run (3 lines)

```bash
npm install -g keymux
export KEYS=sk-1234,sk-5678,sk-9012
keymux
```

Your proxy is now running on `http://localhost:3000` 🎉

### Use with OpenAI SDK

```python
import openai

# Just change the base URL - everything else stays the same!
client = openai.OpenAI(
    base_url="http://localhost:3000/v1",  # Point to KeyMux
    api_key="any-value"  # KeyMux handles the real keys
)

response = client.chat.completions.create(
    model="gpt-4",
    messages=[{"role": "user", "content": "Hello!"}]
)
```

## 📚 Configuration

### Environment Variables (Recommended)

```bash
# Simple setup - all keys treated as OpenAI
export KEYS=sk-key1,sk-key2,sk-key3
export PORT=3000
export STRATEGY=round-robin

# Provider-specific keys
export OPENAI_KEYS=sk-openai1,sk-openai2
export ANTHROPIC_KEYS=sk-ant-1,sk-ant-2
export GOOGLE_KEYS=google-key-1

# Advanced options
export LOG_LEVEL=info
export LOG_FORMAT=json
export DASHBOARD_ENABLED=true
```

### JSON Configuration

```json
{
  "port": 3000,
  "strategy": "least-used",
  "providers": {
    "openai": {
      "name": "openai",
      "baseUrl": "https://api.openai.com/v1",
      "keys": [
        { "id": "primary", "value": "sk-...", "metadata": { "priority": 10 } },
        { "id": "backup", "value": "sk-...", "metadata": { "priority": 5 } }
      ],
      "models": ["gpt-4", "gpt-3.5-turbo"]
    }
  },
  "dashboard": {
    "enabled": true
  }
}
```

### CLI Options

```bash
keymux start \
  --keys sk-1,sk-2,sk-3 \
  --port 3000 \
  --strategy failover \
  --log-level debug \
  --config ./keymux.json
```

## 🔄 Rotation Strategies

| Strategy | Description | Best For |
|----------|-------------|----------|
| **round-robin** | Cycles through keys sequentially | Even load distribution |
| **least-used** | Prefers keys with lowest usage count | Balanced usage optimization |
| **failover** | Primary key with backup fallbacks | High availability setups |
| **weighted** | Routes based on key priority/quotas | Cost optimization |
| **cost-optimized** | Prefers cheaper keys first | Budget-conscious usage |

## 🏥 Health Monitoring

KeyMux automatically monitors key health and performance:

- **Rate Limit Detection**: Parses provider headers and switches before hitting limits
- **Error Tracking**: Monitors consecutive failures and error rates
- **Auto-Recovery**: Re-enables keys when they recover
- **Latency Monitoring**: Tracks average response times per key

## 🔌 API Endpoints

### OpenAI-Compatible
```
POST /v1/chat/completions   - Chat completions
POST /v1/completions        - Text completions  
POST /v1/embeddings         - Generate embeddings
GET  /v1/models            - List available models
```

### KeyMux Management
```
GET  /health               - Service health check
GET  /keys                 - Key status and metrics
GET  /metrics              - Prometheus metrics
GET  /dashboard            - Web dashboard
POST /keys/:id/disable     - Disable specific key
POST /keys/:id/enable      - Enable specific key
```

## 🐳 Docker Deployment

### Docker Compose (Recommended)

```yaml
# docker-compose.yml
services:
  keymux:
    image: keymux/keymux:latest
    ports:
      - "3000:3000"
    environment:
      - KEYS=sk-key1,sk-key2,sk-key3
      - STRATEGY=least-used
      - LOG_LEVEL=info
    restart: unless-stopped
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:3000/health"]
      interval: 30s
      timeout: 10s
      retries: 3
```

```bash
docker-compose up -d
```

### Standalone Docker

```bash
docker run -d \
  -p 3000:3000 \
  -e KEYS=sk-key1,sk-key2 \
  -e STRATEGY=round-robin \
  --name keymux \
  keymux/keymux:latest
```

### Build from Source

```bash
git clone https://github.com/princetechs/keymux.git
cd keymux
docker build -t keymux .
```

## 📊 Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Your App      │───▶│     KeyMux      │───▶│  LLM Provider   │
│  (OpenAI SDK)   │    │   Proxy Server  │    │ (OpenAI/etc.)   │
└─────────────────┘    └─────────────────┘    └─────────────────┘
                              │
                              ▼
                       ┌─────────────────┐
                       │   Dashboard     │
                       │   & Metrics     │
                       └─────────────────┘
```

### Request Flow

1. **Request Reception**: Client sends standard OpenAI request
2. **Model Routing**: Determine which provider supports the model
3. **Key Selection**: Strategy picks optimal key based on health/usage
4. **Request Transformation**: Adapt request format for target provider
5. **Health Monitoring**: Update key metrics and detect rate limits
6. **Response Processing**: Transform response back to OpenAI format

## 🆚 Comparison

| Feature | KeyMux | LiteLLM | Portkey | OpenRouter |
|---------|--------|---------|---------|-----------|
| **Runtime** | Node.js | Python | Go/Cloud | SaaS |
| **Image Size** | <50MB | ~300MB | ~100MB | N/A |
| **Setup Time** | 30 sec | 5-10 min | 10-30 min | Instant |
| **Key Rotation** | ★★★★★ | ★★★☆☆ | ★★★★☆ | ★★☆☆☆ |
| **Self-Hosted** | ✅ | ✅ | ✅ | ❌ |
| **Zero-Config** | ✅ | ❌ | ❌ | ✅ |

## 🔧 Development

### Setup

```bash
git clone https://github.com/princetechs/keymux.git
cd keymux
npm install
npm run build
```

### Commands

```bash
npm run dev        # Development server with hot reload
npm run build      # Build for production
npm run start      # Start production server
npm run test       # Run test suite
npm run lint       # Lint code
npm run format     # Format code
```

### Project Structure

```
keymux/
├── src/
│   ├── providers/     # LLM provider adapters
│   ├── strategies/    # Key rotation strategies
│   ├── middleware/    # HTTP middleware
│   └── dashboard/     # Web interface
├── tests/
├── docs/
└── docker/
```

## 🧪 Testing

```bash
# Test configuration
keymux config --validate

# Test all keys
keymux test --keys sk-1,sk-2,sk-3

# Health check
curl http://localhost:3000/health

# View dashboard
open http://localhost:3000/dashboard
```

## 📈 Production Deployment

### Kubernetes

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: keymux
spec:
  replicas: 3
  selector:
    matchLabels:
      app: keymux
  template:
    spec:
      containers:
      - name: keymux
        image: keymux/keymux:latest
        ports:
        - containerPort: 3000
        env:
        - name: KEYS
          valueFrom:
            secretKeyRef:
              name: llm-keys
              key: keys
        - name: STRATEGY
          value: "least-used"
        resources:
          requests:
            memory: "64Mi"
            cpu: "50m"
          limits:
            memory: "128Mi"
            cpu: "200m"
```

### Environment Variables for Production

```bash
# Security
export DASHBOARD_AUTH_ENABLED=true
export DASHBOARD_USERNAME=admin
export DASHBOARD_PASSWORD=secure-password

# Performance
export LOG_LEVEL=warn
export LOG_FORMAT=json

# Monitoring
export METRICS_ENABLED=true
export PROMETHEUS_ENDPOINT=/metrics
```

## 🔒 Security

- **Key Protection**: API keys never logged in plain text
- **Dashboard Auth**: Optional basic authentication
- **Request Validation**: Input sanitization and validation
- **Rate Limiting**: Built-in protection against abuse
- **Audit Logging**: Comprehensive request tracking

## 🤝 Contributing

We welcome contributions! Please see [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📜 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🆘 Support

- **GitHub Issues**: [Report bugs or request features](https://github.com/princetechs/keymux/issues)
- **Discussions**: [Community support and questions](https://github.com/princetechs/keymux/discussions)
- **Documentation**: [Full documentation](https://docs.keymux.dev)

## 🎯 Roadmap

- [ ] **Anthropic Provider** - Claude API integration
- [ ] **Google Provider** - Gemini API integration  
- [ ] **Caching Layer** - Response caching for efficiency
- [ ] **Load Balancer** - Multi-instance coordination
- [ ] **Plugin System** - Custom provider extensions
- [ ] **Advanced Analytics** - Cost tracking and optimization
- [ ] **WebUI** - Enhanced dashboard with charts
- [ ] **Enterprise Features** - SSO, audit logs, fine-grained access

---

**Built with ❤️ by the KeyMux team**

*"Never hit a rate limit again"*