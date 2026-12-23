# MERN Todo App – Dự án cuối khóa DevOps

Ứng dụng Todo gồm **ReactJS (frontend) + ExpressJS (backend) + MongoDB (database)**, được đóng gói và triển khai tự động:

| Yêu cầu đề bài | Thực hiện trong repo |
|---|---|
| Dùng Docker cài đặt tất cả ứng dụng | Toàn bộ app, MongoDB, Prometheus, Grafana, exporters, Jenkins đều chạy bằng Docker |
| Dockerfile + docker-compose | `backend/Dockerfile`, `frontend/Dockerfile` (multi-stage + Nginx), `docker-compose.yml` |
| GitHub Actions | `.github/workflows/ci-cd.yml` – test → build & push Docker Hub → deploy VPS |
| Jenkins pipeline | `Jenkinsfile` + `jenkins/` (Jenkins chạy bằng Docker) |
| Monitoring Grafana + Prometheus | `monitoring/` – phần cứng (node-exporter), container (cAdvisor), **MongoDB (mongodb-exporter)**, backend metrics, Nginx; 3 dashboard tự động provisioning + alert rules |
| Terraform tạo VPS | `terraform/` – AWS EC2 (VPC, subnet, security group, key pair, Elastic IP), tự sinh inventory Ansible |
| Ansible cài đặt + deploy | `ansible/` – cài Docker, copy cấu hình, tạo `.env` từ Ansible Vault, deploy, (tuỳ chọn) cài Jenkins |

## Chứng chỉ

Hoàn thành khóa **DevOps Engineer Fundamental** tại CyberSoft: 2,5 tháng, điểm 8.5/10, xếp loại Very Good (mã chứng chỉ OPS/2026/20263847, cấp ngày 24/12/2026).

![Chứng chỉ DevOps Engineer Fundamental – CyberSoft](docs/chung-chi-devops-cybersoft.png)

## Kiến trúc

```
                Internet
                   │  :80
          ┌────────▼────────┐
          │ frontend (Nginx)│── /api/* ──► backend (Express :8000) ──► mongo (:27017)
          └─────────────────┘                    │ /metrics                 │
                                                 ▼                          ▼
   node-exporter  cadvisor  nginx-exporter ──► Prometheus (:9090) ◄── mongodb-exporter
                                                 │
                                                 ▼
                                            Grafana (:3000)
```

Frontend gọi API bằng đường dẫn tương đối `/api`, Nginx proxy sang container `backend`, nên không cần sửa code khi đổi domain/IP.

## Cấu trúc thư mục

```
backend/            ExpressJS API (+ /api/health, /metrics)
frontend/           ReactJS, build ra static và serve bằng Nginx
docker-compose.yml  App + monitoring
monitoring/         prometheus.yml, alert rules, Grafana datasource & dashboards
deploy/deploy.sh    Script deploy trên VPS (dùng chung cho Actions, Jenkins, Ansible)
.github/workflows/  GitHub Actions
Jenkinsfile         Jenkins pipeline
jenkins/            Dockerfile + compose để chạy Jenkins
terraform/          Hạ tầng AWS
ansible/            Playbook cài đặt và deploy
scripts/            gen-dashboards.js (sinh lại JSON dashboard Grafana)
```

---

## Bước 1 – Chạy Localhost

Cần Node 18+ và MongoDB (có thể chạy nhanh bằng `docker run -d -p 27017:27017 mongo:7.0`).

```bash
# Backend
cd backend
cp .env.example .env      # sửa MONGO_URI, JWT_SECRET
npm install
npm start                 # http://localhost:8000

# Frontend (terminal khác)
cd frontend
cp .env.example .env      # REACT_APP_API_URL=http://localhost:8000/api
npm install
npm start                 # http://localhost:3000
```

## Bước 2 – Chạy bằng Docker Desktop

```bash
cp .env.example .env      # đổi mật khẩu
docker compose up -d --build
docker compose ps
```

| Dịch vụ | URL |
|---|---|
| Web Todo | http://localhost |
| API health | http://localhost/api/health |
| Grafana | http://localhost:3000 (user/pass trong `.env`) |
| Prometheus | http://localhost:9090 (Status → Targets phải đều UP) |

> Mật khẩu MongoDB nằm trong URI kết nối, nên tránh các ký tự `@ : / ? #`.
> Trên Docker Desktop (Windows/Mac) node-exporter đo máy ảo Docker, không phải máy thật – lên VPS Linux sẽ đo đúng phần cứng.

Dashboards Grafana (folder **Todo App**):
1. **VPS – Phần cứng**: CPU, RAM, Disk, Network, Load, Uptime
2. **MongoDB – Trạng thái database**: UP/DOWN, connections, operations/s, dung lượng, số document
3. **Ứng dụng & Containers**: request/s, lỗi 5xx, latency p95, CPU/RAM từng container

Có thể import thêm dashboard cộng đồng: `1860` (Node Exporter Full), `14612`/`12079` (MongoDB), `14282` (cAdvisor).

## Bước 3 – Tạo VPS bằng Terraform (AWS)

Cần: tài khoản AWS, `aws configure`, Terraform ≥ 1.5, SSH key (`ssh-keygen -t rsa -b 4096`).

```bash
cd terraform
cp terraform.tfvars.example terraform.tfvars   # đặt admin_cidr = IP của bạn/32
terraform init
terraform plan
terraform apply
terraform output                               # IP VPS, URL
```

Terraform tạo VPC, subnet public, Internet Gateway, Security Group (80/443 public; 22/3000/9090/8080 chỉ IP admin), EC2 Ubuntu 24.04 (t3.small, 20GB, swap 2GB), Elastic IP và tự ghi `ansible/inventory.ini`.

Xoá hạ tầng khi xong: `terraform destroy`.

> Dùng VPS thuê ở nhà cung cấp khác (Vultr, DigitalOcean, VPS Việt Nam…)? Bỏ qua bước này, copy `ansible/inventory.ini.example` → `ansible/inventory.ini` và điền IP.

## Bước 4 – Cài đặt & deploy bằng Ansible

Chạy từ Linux/WSL/Mac (Ansible không chạy trực tiếp trên Windows).

```bash
cd ansible
ansible-galaxy collection install -r requirements.yml
cp group_vars/all/vault.yml.example group_vars/all/vault.yml   # điền mật khẩu
ansible-vault encrypt group_vars/all/vault.yml
# sửa group_vars/all/vars.yml: dockerhub_username, git_repo_url, app_url (domain)
ansible-playbook site.yml --ask-vault-pass
```

Playbook gồm các role:
- `common`: cập nhật apt, cài gói cơ bản, timezone
- `docker`: cài Docker Engine + Compose plugin từ repo chính thức
- `app`: copy `docker-compose.yml`, `monitoring/`, `deploy/`, tạo `.env` (quyền 600) từ Vault, deploy và kiểm tra health
- `jenkins` (khi `install_jenkins: true`): chạy Jenkins trên VPS và in mật khẩu admin

Image lấy từ Docker Hub (do CI push). Nếu chưa có image, đặt `build_on_server: true` để clone source và build ngay trên VPS.

> WSL: nếu repo nằm trên ổ Windows (`/mnt/c/...`), Ansible sẽ bỏ qua `ansible.cfg` vì thư mục world-writable. Copy repo vào home WSL hoặc chạy `export ANSIBLE_CONFIG=$PWD/ansible.cfg`.

## Bước 5 – CI/CD tự động

### GitHub Actions
Vào **Settings → Secrets and variables → Actions** tạo:

| Secret | Giá trị |
|---|---|
| `DOCKERHUB_USERNAME` | user Docker Hub |
| `DOCKERHUB_TOKEN` | Access Token Docker Hub |
| `VPS_HOST` | IP/domain VPS |
| `VPS_USER` | `ubuntu` |
| `VPS_SSH_KEY` | nội dung private key (`~/.ssh/id_rsa`) |

Mỗi lần push lên `main`: **test** (npm ci, kiểm tra backend, build React, validate compose) → **docker** (build & push image tag `latest` + commit SHA) → **deploy** (scp cấu hình, chạy `deploy.sh <sha>`, health check). Pull request chỉ chạy bước test.

### Jenkins
```bash
cd jenkins && docker compose up -d --build     # http://localhost:8080 hoặc http://<VPS>:8080
docker exec jenkins cat /var/jenkins_home/secrets/initialAdminPassword
```
1. Cài suggested plugins, tạo admin.
2. **Manage Jenkins → Credentials** tạo: `dockerhub-cred` (Username/Password), `vps-ssh-key` (SSH Username with private key), `vps-host` (Secret text).
3. Tạo job **Multibranch Pipeline** (hoặc Pipeline from SCM) trỏ tới repo GitHub, Script Path = `Jenkinsfile`.
4. Thêm GitHub webhook `http://<jenkins>:8080/github-webhook/` để build khi push.

Pipeline: Checkout → Test backend → Build frontend → Build Docker images → Push Docker Hub → Deploy VPS (chỉ nhánh `main`).

> Không bật đồng thời deploy của GitHub Actions và Jenkins trên cùng VPS nếu không cần – chọn một làm chính, cái kia để demo.

## Domain thật & HTTPS (điểm cộng)
1. Trỏ bản ghi **A** của domain về IP VPS (`terraform output vps_public_ip`).
2. Đặt `app_url: https://your-domain` trong Ansible rồi chạy lại playbook (cập nhật link reset password).
3. HTTPS nhanh nhất: bật proxy Cloudflare (SSL mode *Flexible*), hoặc thêm Certbot/Nginx reverse proxy trên VPS.

## Kiểm tra nhanh trên VPS
```bash
cd /opt/todo-app
docker compose ps
docker compose logs -f backend
curl http://localhost/api/health
```

## Gợi ý video demo
1. Giới thiệu kiến trúc & cấu trúc repo
2. Chạy localhost → Docker Desktop
3. `terraform apply` tạo VPS
4. `ansible-playbook site.yml` cài đặt & deploy
5. Sửa code, push → GitHub Actions/Jenkins tự deploy
6. Mở Grafana: dashboard phần cứng, MongoDB; tắt container mongo để thấy trạng thái DOWN
