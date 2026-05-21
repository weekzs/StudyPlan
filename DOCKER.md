# Docker 部署说明

这个项目可以完整打包进 Docker：浏览器只负责打开页面，正式数据由容器内的 Node 服务写入 Docker volume。

数据 JSON 当前为 v4，包含书籍/科目、阅读记录、日期计划、每日习惯、每日习惯完成日志、复习便签和考研倒计时。升级镜像时会自动补齐新字段，不会因为新增功能丢掉已有进度。

## 启动

```bash
docker compose up -d --build
```

启动后访问：

```text
http://127.0.0.1:50808
```

默认端口映射在 `docker-compose.yml` 里：

```yaml
ports:
  - "127.0.0.1:50808:80"
```

如果 50808 被占用，可以把左边端口改成其他高位端口，例如 `50919:80`。

## 数据保存在哪里

默认使用 Docker 命名数据卷：

```yaml
volumes:
  - study-plan-data:/data
```

应用实际写入的文件是容器内：

```text
/data/study-plan-data.json
```

所以：

- 重启容器，数据还在。
- 重新 build 镜像，数据还在。
- 删除容器但保留 volume，数据还在。
- 删除 `study-plan-data` 这个 volume，数据才会丢。

日常升级或重新启动只需要：

```bash
docker compose up -d --build
```

不要为了普通重启执行 `docker compose down -v`。`-v` 会删除 volume，也就是删除你的学习数据。

查看 volume：

```bash
docker volume ls
docker volume inspect plan_study-plan-data
```

如果你的 Compose 项目名不是 `plan`，volume 名会不同，以 `docker volume ls` 输出为准。

## 备份数据

把 volume 里的 JSON 复制出来：

```bash
docker compose exec study-plan cat /data/study-plan-data.json > study-plan-data.backup.json
```

恢复时可以先停服务，再把备份写回容器：

```bash
docker compose up -d
docker compose exec -T study-plan sh -c 'cat > /data/study-plan-data.json' < study-plan-data.backup.json
docker compose restart study-plan
```

## 想让数据文件出现在项目目录

把 `docker-compose.yml` 的 volume 改成目录挂载：

```yaml
volumes:
  - ./data:/data
```

之后数据会出现在项目目录：

```text
./data/study-plan-data.json
```

这种方式更方便手动查看和备份，但要注意不要把 `data/` 提交到 Git。

## 常用命令

```bash
docker compose logs -f
docker compose restart
docker compose down
```

只停止并删除容器，不删除数据：

```bash
docker compose down
```

连数据卷一起删除：

```bash
docker compose down -v
```

`down -v` 会删除学习数据，执行前请确认已经备份。
