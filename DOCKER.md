# Docker 部署说明

这个项目可以完整打包进 Docker：浏览器只负责打开页面，正式数据由容器内的 Node 服务写入 Docker volume。

数据 JSON 当前为 v10，包含服务端维护的 `revision`，以及书籍/科目、阅读记录、轮次截止日期、日期计划、每日习惯、每日习惯完成日志、复习便签/书籍笔记、学习足迹图片记录和考研倒计时。书籍支持暂停预测和隐藏时间轴；便签支持关联书籍、Markdown、不限数量的图片附件和 Markdown 导出。升级镜像时会自动把 v9 数据迁移为 revision 0。

升级前请先备份整个 `/data`。前后端需要同步部署；一旦新版本保存过超过 6 张附件的数据，不要再用旧版本服务写入同一份数据，否则旧版本可能截断附件列表。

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

结构化数据请求体默认限制为 16 MB，可以通过环境变量调整：

```yaml
environment:
  MAX_DATA_BODY_MB: 16
```

单张图片仍限制为 10 MB，只接受 jpg、png 和 webp。未提交上传可幂等回滚；服务启动时会清理超过 24 小时且未登记、未引用的孤儿文件。

## 数据保存在哪里

默认使用 Docker 命名数据卷：

```yaml
volumes:
  - study-plan-data:/data
```

应用实际写入的文件是容器内：

```text
/data/study-plan-data.json
/data/uploads/
```

JSON 只保存结构化数据和图片路径；学习足迹和便签上传的原图、缩略图会保存在 `/data/uploads/YYYY-MM/`。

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

把 volume 里的 JSON 和图片目录一起打包出来：

```bash
docker compose exec study-plan tar -C /data -czf - study-plan-data.json uploads > study-plan-backup.tar.gz
```

恢复时可以先启动容器，再把备份解回 `/data`：

```bash
docker compose up -d
docker compose exec -T study-plan tar -C /data -xzf - < study-plan-backup.tar.gz
docker compose restart study-plan
```

如果你只想备份 JSON（不包含图片），可以使用：

```bash
docker compose exec study-plan cat /data/study-plan-data.json > study-plan-data.backup.json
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
./data/uploads/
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
