import { defineConfig } from 'vite';

// 演示页按真实宿主的方式消费两个包（workspace 链接 + package.json exports 指向 dist），
// 不做 src 别名：先构建包，再跑演示，验证的就是发布产物的实际形态。
export default defineConfig({
    server: {
        port: 5199,
        strictPort: true,
    },
});