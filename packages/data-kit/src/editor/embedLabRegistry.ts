/**
 * 嵌入测试台右键入口注册点（宿主应用注入）。
 *
 * data-kit 是通用数据源包，不感知具体应用的开发服务地址；宿主（admin）在启动时
 * 通过 registerEmbedLabOpener 注入「打开嵌入测试台」的实现，数据组件右键菜单即
 * 自动出现「嵌入测试」项（未注入时不渲染，生产/独立复用零副作用）。点击时把当前
 * 组件的 sourceKey 回传宿主，由宿主决定携带的目标地址与参数。
 */

export interface EmbedLabOpenContext {
    /** 触发入口的数据组件标识（api_route），宿主可据此定位/补充上下文。 */
    sourceKey?: string;
}

export type EmbedLabOpener = (context: EmbedLabOpenContext) => void;

let activeOpener: EmbedLabOpener | null = null;

/** 注入（或传 null 撤销）嵌入测试台打开器；须在应用渲染前调用。 */
export const registerEmbedLabOpener = (opener: EmbedLabOpener | null): void => {
    activeOpener = opener;
};

/** 取当前打开器；未注入返回 null（右键菜单据此决定是否渲染入口）。 */
export const getEmbedLabOpener = (): EmbedLabOpener | null => activeOpener;