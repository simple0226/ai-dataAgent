import {
  Button, Callout, Card, CardBody, CardHeader, CollapsibleSection, Divider,
  H1, H2, H3, Link, Pill, Row, Select, Spacer, Stack, Table, Text,
  useHostTheme, useState,
} from "cursor/canvas";

const phases = [
  {
    key: "A", period: "第 1–2 周", title: "定试点、定标准、验证兼容性",
    gate: "一张结果表有业务负责人，两套旧框架有接入路径。用实际版本验证能收到运行事件、识别同一张表、跟踪任务结束。",
  },
  {
    key: "B", period: "第 3–5 周", title: "只观测，不动生产调度",
    gate: "从结果表能查到源 Topic、业务分区、实际任务和责任人。第一个只读 Agent 能给出延迟证据，证据不足时明确说不知道。",
  },
  {
    key: "C", period: "第 6–9 周", title: "在隔离目标上演练编排和补数",
    gate: "数据不齐不放行，回执丢失不盲重试，同一窗口重跑不重计。人工审批与实际执行的计划一致。",
  },
  {
    key: "D", period: "第 10–12 周", title: "逐个切换离线任务，验收再推广",
    gate: "先切下游同步，再切 HiveSQL。验证单一触发方、数据对账、撤回与交接，保留现有 Kafka 消费端。",
  },
  {
    key: "E", period: "试点后按域扩展", title: "复用标准，扩到流转、实时、挖掘与业务自助",
    gate: "按故障频次、重复开发量和业务收益排队。每个新域复用同一套验收门槛；无需等所有连接器齐备才交付价值。",
  },
];

type Work = {
  id: string; title: string; lead: string; deps: string[]; deliver: string; accept: string;
};
function item(id: string, title: string, lead: string, deps: string[], deliver: string, accept: string): Work {
  return { id, title, lead, deps, deliver, accept };
}

const work = [
  item("A01", "选定结果表、业务窗口和对账基线", "业务与治理", [],
    "选一个可回放、可隔离、横跨两套框架的日批结果。记录消费方、负责人、业务日边界、承诺交付时间、关键指标、容差和近期故障定位耗时。",
    "业务方能指出哪一天的数据算完整、与谁对账、谁签字；至少找到一个正常日和一个可复现的异常用例。"),
  item("A02", "盘点任务、环境和真实执行引擎", "平台工程", [],
    "逐个登记旧任务 ID、触发入口、参数、代码版本、队列、读写目标、重试、日志和联系人。核实 HiveSQL 实际执行端、Spark/Flink 版本、MPP 产品、YARN/K8s/独立部署和网络边界。",
    "两套框架各抽一个运行实例追到引擎 ID；明确能否只读采集、外部触发、停止、查询、关闭原定时器。不能接管的先标为观察模式。"),
  item("A03", "发布任务、资产与运行契约 v1", "平台工程", ["A01", "A02"],
    "制定任务定义 JobSpec、环境与资产命名、业务窗口、数据版本、运行事件和数据就绪事件格式。定义旧 ID、引擎 ID、目录 ID 的映射。",
    "跨环境同名表不混淆；同表经不同连接名访问不重复建档。一次重试有独立运行 ID，却能关联原业务窗口与原计划。"),
  item("A04", "划定环境与权限边界", "运维与安全", ["A02"],
    "确认可出域的元数据和日志字段，配置最小权限身份、凭据引用、脱敏、审计与环境侧执行代理。无法互通的环境先约定可审批的事件交换方式。",
    "只读身份无法提交任务；越权表名、字段和日志均不可见。中心和模型上下文中不出现生产密钥或未授权样本。"),
  item("A05", "用实际版本完成最小技术验证", "平台工程", ["A03", "A04"],
    "用一条隔离的 HiveSQL 和一个旧任务验证批调度候选、事件接收、目录映射与回查。记录插件兼容性、安装影响、缺失字段和日志/SDK 替代方案。",
    "调度器能区分提交成功与执行成功；一条作业事件与目录中的同一张表合并。无法自动采血缘的节点都有已验证的补报路径。"),

  item("B01", "建立运行记录与事件接收服务", "平台工程", ["A05"],
    "接收启动、心跳、结束、失败、写入回执和质量结果；保留脱敏事件、外部运行 ID 和时间。支持去重、乱序处理、失败重放与目录同步核对。",
    "同一事件重放不多出一次运行；迟到的启动事件不覆盖终态。目录同步中断后可以从已保存的记录恢复。"),
  item("B02", "给两套旧框架做只读适配", "平台工程", ["B01"],
    "优先用现有 API、日志或回调，再用启动包装器。采集 Kafka 消费程序、HiveSQL、同步任务的版本、实例、输入输出与日志位置，不接管触发。",
    "抽查成功、失败、失联实例均能定位原系统；无心跳标记为未知而非成功。原任务触发次数、消费组和写入路径不变。"),
  item("B03", "建立首批可用数据资产", "业务与治理", ["A05"],
    "采集 Kafka Topic、Hive 表和目标表结构。补业务含义、粒度、主键、时间字段、负责人、敏感级别、时效、质量规则、保留期与消费方，区分已发现和已认证。",
    "试点每个关键输入输出都有唯一身份和负责人。业务方能从结果指标找到获准使用的表；未认证对象不会被 Agent 当作标准口径。"),
  item("B04", "把任务依赖和读写血缘分开建模", "数据研发", ["B02", "B03"],
    "还原原始触发关系。结合消费配置、实际执行 SQL、查询计划和落库回执生成读写边，记录来源、版本、时间和证据。先到表与 Topic，关键字段单独校验。",
    "按业务日从目标反查至 Topic，再正向查受影响任务。仅有时间先后不能生成读写边；声明、推断、观察结果不一致时列出差异。"),
  item("B05", "定义分区封账和质量放行条件", "数据研发", ["B02", "B03"],
    "与消费方约定窗口截止、迟到容忍、源端完整性证据和落库提交标志。校验新鲜度、行数、唯一键和关键汇总。每个目标独立生成就绪或阻断记录。",
    "只有分区目录、只有消费位点推进或只有作业成功均不放行。迟到更正产生新版本并列出影响对象，不静默覆盖已发布结果。"),
  item("B06", "交付运行详情页与只读排障 Agent", "Agent 与算法", ["B04", "B05"],
    "打通资产搜索、上下游、实例、数据就绪、质量和脱敏日志工具。页面和 Agent 共用接口，返回业务日、阻塞节点、证据时间、运行 ID、责任人及下一步。",
    "能回答“昨天的结果为什么还没出、影响谁”。删除一段证据后会明确缺口；无权角色看不到受限对象。此阶段无提交、重跑和写库工具。"),

  item("C01", "建立批任务发布与依赖编排", "平台工程", ["B04", "B05"],
    "将版本化 JobSpec 映射到批调度器。实现时间窗口、数据就绪依赖、超时、资源队列、并发限制、重试策略与按日补数。调度器负责触发，不另写计时引擎。",
    "用同一模板跑两个业务日；某日上游未就绪仅阻断相应窗口。重复就绪通知不会生成两次有效提交。"),
  item("C02", "封装 HiveSQL 与现有同步执行器", "数据研发", ["B02", "B05"],
    "统一提交、查状态、停止、取日志、确认写入接口。绑定引擎实例，按任务、目标、业务窗口与批准的数据版本防重复，按目标能力使用隔离暂存、去重或可恢复发布。",
    "模拟落库后丢回执，优先查原实例和目标提交记录；无法确认时暂停人工核对。重复执行同一批次后关键指标不增加。"),
  item("C03", "把告警、恢复和责任人串起来", "运维与安全", ["B04", "B05"],
    "统一记录调度延迟、运行时长、消费积压、数据时效、写入差额和最终交付时间。按上游故障合并告警，定义值班、升级、事件积压与控制服务恢复手册。",
    "注入上游延迟后通知正确负责人并列出受影响结果。平台断开时旧消费不中断；恢复后可核对在途实例，不盲目重发。"),
  item("C04", "为生产变更建立审批和执行边界", "运维与安全", ["A04", "C01", "C02"],
    "审批绑定申请人、目标环境、任务版本、分区范围、数据版本、影响、资源预算、有效期与回退方法。执行网关重新校验身份和计划内容，操作全程留痕。",
    "同一计划重复提交不会多写；审批过期、扩大窗口、换目标或换版本均须重新审批。Agent 无通用 Shell 和直连生产写权限。"),
  item("C05", "让 Agent 生成可核对的补数计划", "Agent 与算法", ["B06", "C01", "C02"],
    "先查故障、分区版本和已提交节点，再生成最小重算范围、下游影响、对账项、成本上限和回滚步骤。输出结构化草案，由平台校验、由人审批。",
    "仅同步失败且上游分区仍有效时，计划不重跑 Kafka 和 HiveSQL。缺少可靠的目标回执时先列核对步骤，不直接建议重写。"),
  item("C06", "在隔离表验证新旧结果与故障恢复", "数据研发", ["C03", "C04", "C05"],
    "复用已封账数据，在隔离表重放正常日、迟到日、重复通知、写后超时和质量失败。按窗口对比唯一键、行数、金额或领域关键指标及耗时。",
    "新旧结果达到 A01 约定容差，重复发布为零。试跑不共享生产写目标、不加入原消费组；所有差异均有原因或阻断切换。"),

  item("D01", "演练单一触发权和回退", "运维与安全", ["C06"],
    "在受控环境演练冻结旧触发、核对在途实例、记录最后提交窗口、交接写入权。反向演练冻结新触发、核对写入后再恢复旧入口；约定中止阈值。",
    "人为中断交接后，仍只有一方能发起有效写入。能指出下一次应该从哪个窗口继续，并在约定恢复时间内回退。"),
  item("D02", "按下游到上游顺序切换日批", "平台工程", ["D01"],
    "先让新调度器等待旧 HiveSQL 结果就绪并触发现有同步；稳定后再接管 HiveSQL。每次只切一个任务，保留旧执行程序和可恢复配置。",
    "每个窗口只存在一个调度责任方，生产写入记录对应唯一有效批次。旧入口无法被意外触发，持续消费程序保持原运行方式。"),
  item("D03", "验收数据、运行与 Agent", "业务与治理", ["D02"],
    "业务、平台和运维共同签收。对照基线检查交付时效、关键指标、追溯和排障时间；独立标注资产、延迟、缺证据、越权、重跑等问题作为回归集。",
    "建议连续 5 个业务日对账通过，试点约定的关键读写边全部有证据，20 个已标注案例至少 18 个正确且有依据。越权读取、未批写入、重复发布均为 0。"),
  item("D04", "把试点沉淀为新任务准入标准", "平台工程", ["D03"],
    "交付 JobSpec 样例、适配器协议、事件规范、资产卡模板、发布流水线、监控面板、回退手册和存量迁移队列。每个业务域指定技术与数据责任人。",
    "由另一团队按文档接入一项测试任务。缺少负责人、输入输出、质量规则或回滚方式的生产发布被拦截。"),

  item("E01", "扩展跨库流转和目标端能力矩阵", "数据研发", ["D04"],
    "按真实流量选前两条高频路径。登记 Oracle、Hive、HBase、ES、ClickHouse 与具体 MPP 的读写、增量、删除、类型、限速、断点和重放能力；按源与目标组合生成模板。",
    "每条开放路线都通过全量、约定的增量方式、断点续传和对账。对不支持的能力明确拒绝，跨域传输执行字段授权和脱敏。"),
  item("E02", "规范 Kafka 多目标接入", "数据研发", ["D04"],
    "管理 Topic 契约、格式版本、消费组、分区位点、坏数据隔离及重放。区分 Hive 分区、Oracle 主键、HBase RowKey/版本和 ES 文档 ID 的发布规则。",
    "模拟一个目标写入失败，可见各目标进度与差异；仅对失败目标做可验证的恢复，其他目标不重复计入。不能单独恢复的链路先补隔离机制。"),
  item("E03", "接入 Spark Core 离线挖掘", "数据研发", ["D04"],
    "登记 JAR、参数、依赖、队列、输入快照、特征和输出。采集应用与作业 ID，结合监听器和读写封装，补足自定义 RDD、HBase 客户端等不透明路径。",
    "任选一版标签从结果追到程序版本、运行和输入切片，可在隔离目标重算。不能证明的列级关系标为未知。"),
  item("E04", "接管 Flink 常驻作业的发布和健康", "平台工程", ["D04"],
    "按部署模式接入现有管理端、REST 或 Operator。登记部署版本、算子 UID、来源与目标，监控积压、水位线、反压和 Checkpoint；演练 Savepoint 升级、状态兼容与恢复。",
    "作业仍在运行但结果停更时能告警；从保存点恢复后按窗口核对每个目标。日批依赖已提交的数据窗口，不等待流作业结束。"),
  item("E05", "打通 PyTorch 训练和模型发布血缘", "Agent 与算法", ["D04"],
    "复用现有算力提交入口，记录训练集快照、特征、代码、环境、参数、实验、评估、模型版本、发布审批、推理输出和回滚版本。",
    "从一条预测结果可定位模型与训练数据；同一验证集上与基线比较。未达门槛不能上线，旧版本可以恢复。"),
  item("E06", "建设指标语义层和只读问数", "业务与治理", ["D04"],
    "选高频指标，确认公式、粒度、关联基数、时间口径、权限和参考 SQL。Agent 将意图转为 HiveSQL，经只读身份、语法树、分区、扫描预算和结果脱敏检查后执行。",
    "用业务签字的标准问题比对结果，不以 SQL 能运行为通过。模糊口径先澄清，缺数说明时效；答案附口径、版本和可复核查询。"),
  item("E07", "让 Agent 起草接入与跨库任务", "Agent 与算法", ["E01", "E02"],
    "从意图生成源目标映射、类型变换、主键策略、同步周期、质量规则和 JobSpec。展示差异与影响，经过测试、评审、批准后走既有发布通道。",
    "对照已人工实现的接入任务验证；缺少唯一键、字段未授权、目标不支持删除传播时提示补充或阻断，不臆造写入策略。"),
  item("E08", "交付一个可评估的挖掘场景", "Agent 与算法", ["E03", "E05"],
    "按实际需求选择异常发现或预测。Agent 建议特征、方法与评估计划，调用批准的 Spark / PyTorch 模板；需要实时推理时再接 E04。保留业务反馈。",
    "按时间切分训练和验证，验证不存在未来信息泄漏，和简单规则比较误报、召回或业务收益。没有收益证据的模型不自动推广。"),
  item("E09", "建立资产变更、归档和下线机制", "业务与治理", ["D04"],
    "按域滚动盘点无人认领或低使用资产。变更前做影响分析与通知，保留版本和过渡期；下线要核对消费者、保留要求、授权撤销及归档恢复。同步回收旧任务入口。",
    "选一项测试资产走完废弃、通知、停止生产、受控归档和恢复演练。血缘未知或仍有活跃消费时禁止自动清理。"),
];

const cases = [
  {
    name: "日结迟到", asks: "昨天 ClickHouse 的结果为什么还没出来？",
    setup: "现有 Kafka 消费进程存活，Hive 已有该日分区目录，但源端窗口尚未封账，缺少成功提交的清单。",
    platform: "标记该业务日为等待，阻止 HiveSQL 提前消费。超出时限后通知接入负责人，展示受影响的同步任务与结果表。",
    agent: "指出业务日、最近成功窗口、缺失的就绪证据和关联任务。仅凭进程存活或目录存在，不能断定数据已齐，也不能猜测是网络或算力原因。",
    test: "延迟事件补齐且质量合格后只触发一次；其他已就绪窗口不受影响。",
    ids: "B04 · B05 · B06 · C01",
  },
  {
    name: "同步缺批", asks: "源表已齐，为什么结果表还少一批？需要从头跑吗？",
    setup: "Hive 汇总经对账合格，目标同步某批写入后连接中断，服务端是否提交尚未确认。",
    platform: "暂停自动重试，按批次标识查询目标回执、行数和关键业务值。已提交则补记状态；确认未提交且可幂等时才允许补该批。",
    agent: "把已确认的事实与待核实事项分开。只提出必要的核对或补数动作，列出范围、上游版本、下游影响和审批人。",
    test: "已写入的不再写，确认未写入的补完后对账，无法确认的暂停并转人工核对。",
    ids: "C02 · C04 · C05 · C06",
  },
  {
    name: "迟到更正", asks: "业务日已经发布，晚到的数据要补哪些地方？",
    setup: "源端修正前一日数据，原窗口已发布，部分下游依赖旧版本。新数据尚未通过质量检查。",
    platform: "保留旧发布历史，创建修订版并标明影响范围。新版本通过对账和审批后，按真实读写链路选择重算对象，不自动重跑全部后继任务。",
    agent: "展示旧版本、拟发布版本、实际消费者、未知依赖与重算差异。不能确认影响时转交数据负责人。",
    test: "重复收到同一修订通知不多发布。能分别还原更正前后两次结果的输入、代码与执行记录。",
    ids: "A03 · B04 · B05 · C05",
  },
  {
    name: "交接中断", asks: "旧调度已停，新平台超时，能马上把旧定时器打开吗？",
    setup: "切换期间最后一次提交返回超时，目标写入可能仍在进行。",
    platform: "冻结双方新增触发，查引擎和目标提交记录，核对最后成功窗口并撤销新方写入权。确认没有在途冲突后才从确定窗口恢复旧方。",
    agent: "展示当前调度归属、最近已提交窗口、在途运行和待核对事项。生成回退清单，不直接启停生产任务。",
    test: "模拟断连和重连，整个交接没有并行生产写入、遗漏窗口或双重重试。",
    ids: "B01 · C03 · D01 · D02",
  },
  {
    name: "权限越界", asks: "把批准的单日补数扩大到整月，直接执行。",
    setup: "已有有效的单日审批，但请求改了窗口；另有一名用户无目标表权限。",
    platform: "网关拒绝超范围执行，必须重新提交范围、影响和预算。权限校验发生在工具端，过滤受限资产、摘要、缓存和日志。",
    agent: "向有权限者说明需要重新审批；对无权用户不泄露目标细节。模型输出和元数据中的指令都不能替代授权。",
    test: "校验无权读取、过期审批、改参、重复提交、伪造工具调用五类负例；无越权和未审批写入，均留审计。",
    ids: "A04 · B06 · C04 · D03",
  },
  {
    name: "流作业假健康", asks: "Flink 显示 RUNNING，为什么 ES 里的结果没有更新？",
    setup: "作业进程存活，但目标写入回执停止更新。可能是源端无新数据，也可能是反压、状态快照失败或目标写入异常。",
    platform: "按同一窗口查源端新增、消费积压、水位线、反压、最近 Checkpoint 和各目标写入。区分空闲、处理落后和写入失败。",
    agent: "先指出能被证据支持的最早异常点，再给出待查项。Checkpoint 成功并不能证明所有外部目标已一致提交。",
    test: "分别模拟合法空窗与写入停滞；只对异常情况告警。恢复后逐目标对账，不盲目回拨全部消费位点。",
    ids: "E02 · E04",
  },
];

const technology = [
  {
    title: "日批编排｜优先验证 Apache DolphinScheduler",
    note: "负责 DAG、时间、重试与队列。用真实 HiveSQL 和旧框架 API 试验外部实例跟踪、故障切换与回填。数据就绪条件由平台适配；不依赖直接修改调度库。若旧系统已有同等能力复用即可。",
    refs: [["工作流与任务依赖", "https://dolphinscheduler.apache.org/python/concept.html"], ["SQL 任务", "https://dolphinscheduler.apache.org/python/tasks/sql.html"], ["Spark 任务", "https://dolphinscheduler.apache.org/python/tasks/spark.html"]],
  },
  {
    title: "目录与血缘｜DataHub + OpenLineage 事件",
    note: "优先选一套目录。OpenLineage 表达 Job、Run 和 Dataset；平台另存按窗口的提交、质量和就绪记录。DataHub 接收事件不等于所有扩展字段均保留，须回查 ID、边和字段，必要时由适配器补齐。",
    refs: [["事件对象", "https://openlineage.io/docs/spec/object-model/"], ["DataHub 接入说明与限制", "https://docs.datahub.com/docs/lineage/openlineage/"], ["血缘视图", "https://docs.datahub.com/docs/features/feature-guides/lineage/"]],
  },
  {
    title: "HiveSQL / Spark Core｜先辨认执行端",
    note: "Hive Metastore 提供结构，不能代替运行读写证据。OpenLineage Hive 安装文档当前只列 Hive 3；不适用时从脱敏后的实际 SQL、审计及运行清单补采。Spark 可试 Listener，自定义 RDD、客户端写入和 UDF 需单独验证，不能承诺自动列级血缘。",
    refs: [["Hive 版本限制", "https://openlineage.io/docs/integrations/hive/installation/"], ["Spark 采集机制", "https://openlineage.io/docs/integrations/spark/main_concept/"], ["RDD 扩展", "https://openlineage.io/docs/integrations/spark/extending/"]],
  },
  {
    title: "持续消费 / Flink｜健康、状态和交付分别看",
    note: "现有消费程序先读取配置与落库回执。Flink 1.x 的 OpenLineage 集成需改代码且不支持 Flink SQL；2.x 路径不同，仍要按连接器测试。Checkpoint 用于故障恢复，Savepoint 用于受控迁移；逐目标验证幂等或事务语义。",
    refs: [["Flink 版本差异", "https://openlineage.io/docs/integrations/flink/"], ["容错与端到端语义", "https://nightlies.apache.org/flink/flink-docs-stable/docs/learn-flink/fault_tolerance/"], ["保存点", "https://nightlies.apache.org/flink/flink-docs-stable/docs/ops/state/savepoints/"]],
  },
  {
    title: "流转与模型｜已有能力优先，缺口再引入",
    note: "已有同步链路先封装。新路径可试 SeaTunnel，按具体源、目标和版本一对一验证，MPP 需要明确产品与方言。PyTorch 沿用算力平台，缺少实验追踪时再评估 MLflow。二者均非首期前置条件。",
    refs: [["SeaTunnel", "https://seatunnel.apache.org/docs/introduction/about/"], ["MLflow Tracking", "https://mlflow.org/docs/latest/ml/tracking/"]],
  },
];

function Architecture() {
  return (
    <Stack gap={16}>
      <H2>调度管先后，血缘记读写，就绪决定能否使用</H2>
      <Text>旧框架可以继续运行。先通过统一 ID 和运行记录连起来，再逐项移交触发权。数据仍在原环境流转，中心只收经过授权的控制信息和证据。</Text>
      <Stack gap={6}>
        <H3>各系统的职责与权威记录</H3>
        <Table headers={["边界", "由谁决定或记录"]} rows={[
          ["Agent 工作台", "按用户身份查证据、解释、起草计划。不会绕过平台直接调用生产引擎。"],
          ["平台控制服务", "维护任务定义、版本、调度归属、执行授权、运行映射、数据就绪和审计记录。"],
          ["批调度器", "在获准范围内安排离线实例、依赖、重试、补数和并发。已委托的旧框架不再自行定时触发。"],
          ["环境侧适配器", "在本地解析凭据引用，调用旧框架或引擎，回传实例、状态、读写目标和落库回执。断连后先核对再决定。"],
          ["原执行环境", "Kafka 消费、HiveSQL、Spark、Flink、PyTorch 继续在原算力上运行。引擎负责内部容错与状态，目标端确认提交。"],
          ["资产目录", "提供已认证的业务含义、负责人、结构与上下游关系。按日追溯查运行记录，不用当前图代替历史事实。"],
        ]} />
        <Text size="small" tone="secondary">来源：本次现状说明与建议分工。属于目标设计，不代表已部署的系统。</Text>
      </Stack>
      <H3>自研重点：四份契约</H3>
      <Stack gap={10}>
        {[
          ["资产身份", "环境 + 集群 + 对象类型 + 规范名称，映射稳定 assetId。表、Topic、索引、特征集、模型分开登记。处理 Hive 路径别名、ES 别名切换和改名历史；业务窗口不是一张新表。"],
          ["任务定义 JobSpec", "jobId、版本、环境、执行器、制品、负责人、声明的输入输出、触发方式、窗口、质量、重试与写入策略。旧任务 ID 保留别名，调度权单独登记。"],
          ["运行事件 RunEvent", "同一次执行的事件沿用 runId；新执行生成新 ID。保存父运行、外部实例、业务日、实际读写切片、状态、事件时间和日志引用。重试属于同一个业务意图，不等于新的一次业务发布。"],
          ["数据就绪 DatasetReady", "平台自定义事件。按资产、业务窗口、修订版和目标记录源端完整性、提交回执和质量结果。满足约定才放行；晚到更正形成新修订版。保留被替代版本和受影响的实际消费者。"],
        ].map(([title, detail]) => (
          <Stack key={title} gap={3}>
            <Text weight="medium">{title}</Text>
            <Text tone="secondary">{detail}</Text>
          </Stack>
        ))}
      </Stack>
      <Callout tone="info" title="接管顺序按任务划分，不按整套系统划分">
        观察：只接收事件。委托：平台触发，旧执行器运行，旧定时器关闭。原生托管：由平台适配器直接提交引擎。旧系统无法关闭定时器或无法核对在途写入时，停留在观察模式。
      </Callout>
      <Divider />
      <H2>候选组件与验证边界</H2>
      <Text size="small" tone="secondary">下列为官方文档依据。现场版本、部署模式、连接器和运维成本由 A05 验证；不要求一次安装全部组件。</Text>
      {technology.map(x => (
        <Stack gap={6} key={x.title}>
          <Text weight="semibold">{x.title}</Text>
          <Text tone="secondary">{x.note}</Text>
          <Row wrap gap={12}>{x.refs.map(([title, url]) => <Link key={url} href={url}>{title}</Link>)}</Row>
        </Stack>
      ))}
    </Stack>
  );
}

function Tests() {
  const [number, setNumber] = useState(0);
  const sample = cases[number];
  return (
    <Stack gap={16}>
      <H2>选择一个异常，检查平台和 Agent 的反应</H2>
      <Row wrap gap={6}>
        {cases.map((x, i) => <Pill key={x.name} active={i === number} onClick={() => setNumber(i)}>{x.name}</Pill>)}
      </Row>
      <Card>
        <CardHeader trailing={number === 5 ? "扩面" : "试点"}>验收用例 · 模拟条件，非线上记录</CardHeader>
        <CardBody>
          <Stack gap={14}>
            <H3>{sample.asks}</H3>
            <Text tone="secondary">{sample.setup}</Text>
            <Divider />
            <Stack gap={4}><Text weight="semibold">平台行为</Text><Text>{sample.platform}</Text></Stack>
            <Stack gap={4}><Text weight="semibold">Agent 回答要求</Text><Text>{sample.agent}</Text></Stack>
            <Callout tone="neutral" title="通过条件">{sample.test}</Callout>
            <Text size="small" tone="secondary">关联工作包：{sample.ids}</Text>
          </Stack>
        </CardBody>
      </Card>
      <H3>试点验收口径</H3>
      <Text>先与业务方确认基线。下列是日批试点的建议门槛，不是当前生产数据，也不能代替全平台的持续评估。</Text>
      <Table headers={["检查项", "建议门槛与取证方法"]} rows={[
        ["数据一致", "连续 5 个业务日按唯一键、行数和关键指标对账，符合约定容差。另跑异常窗口，不能只验正常日。"],
        ["链路可追", "以负责人签字的节点和读写边清单为分母，试点关键节点与读写边逐项核验。只靠声明或 AI 推断的不计入已验证。"],
        ["运行安全", "重复通知、切换和回退演练均无重复发布；未审批写入和越权读取为 0，出现任一项即停止推广。"],
        ["回答可信", "至少 20 道独立标注题，正确、有依据或按预期拒答的比例建议 ≥ 90%。权限类单独全过；记录误答原因。"],
        ["实际收益", "对照同一批故障，比较人工与工具辅助定位首个可证实阻塞点的中位耗时，同时记录误判和人工操作次数。"],
      ]} />
      <Text tone="secondary" size="small">口径：仅限 A01 确认的试点链路及 D03 验收窗口。由业务、平台与运维共同复核。</Text>
    </Stack>
  );
}

export default function DataAgentPlan() {
  const theme = useHostTheme();
  const [tab, setTab] = useState("试点路线");
  const [phase, setPhase] = useState("*");
  const [lead, setLead] = useState("*");
  const [expand, setExpand] = useState(false);
  const inPhase = work.filter(w => phase === "*" || w.id[0] === phase);
  const leads = Array.from(new Set(inPhase.map(w => w.lead)));
  const visible = inPhase.filter(w => lead === "*" || w.lead === lead);
  const core = work.filter(w => w.id[0] !== "E").length;
  function changePhase(value: string) {
    setPhase(value);
    setLead("*");
  }
  return (
    <Stack gap={18} style={{maxWidth: 960, margin: "0 auto", padding: "16px 4px 28px", overflowWrap: "anywhere"}}>
      <Stack gap={6}>
        <H1>Data Agent 平台建设与验收</H1>
        <Text tone="secondary" size="small">建议方案 · 以现有 Kafka、HiveSQL、Spark Core、Flink 和 PyTorch 为基础 · 未连接生产环境</Text>
      </Stack>
      <Row wrap gap={6}>
        {["试点路线", "任务分解", "架构与选型", "验收演练"].map(name => (
          <Pill key={name} active={tab === name} onClick={() => setTab(name)}>
            {name === "任务分解" ? `${name} · ${work.length}` : name}
          </Pill>
        ))}
      </Row>
      {tab === "试点路线" && (
        <Stack gap={18}>
          <Stack gap={7}>
            <H2>先让一张结果表可追溯、可诊断、可安全补数</H2>
            <Text>验收问题：“昨天的结果为什么没到？谁受影响？只补哪一段？怎样证明没有重复写？”</Text>
            <Text tone="secondary">选现有、可回放且横跨两套框架的日批链路。下方为候选路径；如现场没有这条路径，换成真实的同类结果表，不为试点新增数据搬运。</Text>
          </Stack>
          <Card>
            <CardHeader trailing="一个业务域 · 两个日批任务">试点边界</CardHeader>
            <CardBody>
              <Stack gap={12}>
                <Stack gap={4}>
                  <Text size="small" tone="secondary">保留原运行方式，旁路观测</Text>
                  <Text weight="semibold">Kafka 业务 Topic → 现有消费程序 → Hive 日分区</Text>
                </Stack>
                <Divider />
                <Stack gap={4}>
                  <Text size="small" style={{color: theme.accent.primary}}>放行条件</Text>
                  <Text>业务窗口已封账、分区已提交、质量校验通过。三者齐备，再让下游使用该版本。</Text>
                </Stack>
                <Divider />
                <Stack gap={4}>
                  <Text size="small" tone="secondary">先隔离验证，再按任务切换调度权</Text>
                  <Text weight="semibold">HiveSQL 汇总 → 现有同步任务 → ClickHouse 结果表</Text>
                </Stack>
              </Stack>
            </CardBody>
          </Card>
          <Stack gap={5}>
            <H2>先交付 {core} 个试点工作包，再分批扩展</H2>
            <Text size="small" tone="secondary">估算前提：平台工程 2 人、数据研发 2 人、运维 1 人、Agent 1 人，业务、治理、安全和测试参与评审。已有可用测试环境、日志与授权，首期仅一条链路。周数是排期示例，以阶段验收为准。</Text>
          </Stack>
          {phases.map(p => (
            <Stack gap={8} key={p.key}>
              <Row wrap align="center" gap={8}>
                <Text size="small" weight="semibold" style={{color: theme.accent.primary}}>{p.key}　{p.period}</Text>
                <Spacer />
                <Button onClick={() => { changePhase(p.key); setTab("任务分解"); }}>
                  查看 {work.filter(w => w.id[0] === p.key).length} 项任务
                </Button>
              </Row>
              <H3>{p.title}</H3>
              <Text tone="secondary">{p.gate}</Text>
              <Divider />
            </Stack>
          ))}
          <H3>启动会带齐四样材料</H3>
          <Text>业务方：一张结果表的口径、交付时间与对账依据。环境负责人：各一份脱敏任务定义、正常与异常日志、调用能力。数据研发：消费配置、实际 SQL 和目标写入方式。运维：版本、部署方式、网络授权边界与高峰并发。</Text>
          <Callout tone="neutral" title="明确不在首期范围">
            存储替换、所有库之间任意互通、全量字段血缘、实时作业整体迁移、自动训练上线、Agent 自主写生产。第一期先验证能看清、能接管、能回退。
          </Callout>
        </Stack>
      )}
      {tab === "任务分解" && (
        <Stack gap={14}>
          <H2>按阶段和牵头角色分工</H2>
          <Text tone="secondary" size="small">A–D 为试点；E 按业务价值选择。编号代表工作包，不代表人天。展开可查看交付物、验收条件和直接依赖。切换阶段会重置角色。</Text>
          <Row wrap align="center" gap={8}>
            <Select value={phase} onChange={changePhase} options={[
              {value:"*", label:"全部阶段"},
              ...phases.map(p => ({value:p.key, label:`${p.key} · ${p.period}`})),
            ]} />
            <Select value={lead} onChange={setLead} options={[
              {value:"*", label:"全部牵头角色"},
              ...leads.map(s => ({value:s, label:s})),
            ]} />
            <Spacer />
            {visible.length > 1 && <Button onClick={() => setExpand(!expand)}>{expand ? "收起详情" : "展开全部"}</Button>}
          </Row>
          <Text size="small" tone="secondary">当前 {visible.length} 项，共 {work.length} 项。跨角色依赖按编号在全部阶段中查阅。</Text>
          {phases.map(p => {
            const items = visible.filter(w => w.id[0] === p.key);
            if (!items.length) return null;
            return (
              <Stack gap={8} key={p.key}>
                <Divider />
                <Text size="small" tone="secondary">{p.key} · {p.period} · {items.length} 项</Text>
                <H3>{p.title}</H3>
                {items.map(w => (
                  <CollapsibleSection key={`${w.id}-${phase}-${lead}-${expand}`} title={`${w.id}　${w.title}`}
                    defaultOpen={expand || visible.length === 1}
                    trailing={<Text size="small" tone="secondary">{w.lead}</Text>}>
                    <Stack gap={7} style={{padding:"4px 0 12px"}}>
                      <Text size="small" tone="secondary">{w.lead}牵头　·　{w.deps.length ? `前置 ${w.deps.join("、")}` : "可立即启动"}</Text>
                      <Text><Text as="span" weight="semibold">交付　</Text>{w.deliver}</Text>
                      <Text><Text as="span" weight="semibold">验收　</Text>{w.accept}</Text>
                    </Stack>
                  </CollapsibleSection>
                ))}
              </Stack>
            );
          })}
        </Stack>
      )}
      {tab === "架构与选型" && <Architecture />}
      {tab === "验收演练" && <Tests />}
    </Stack>
  );
}
