/*
 * 单词森林 · 本地版 —— 录入词库
 * 由「识别课文照片单词表」那个对话直接写入；网页启动时自动读，刷新即生效。
 *
 * 【只改哪里】
 * 只改下面 `window.WF_MY_BOOKS_TEXT = ` 后面两个反引号之间的内容。
 * 首行（赋值那行）和末尾的 `;` 不要动，本文件以外的任何文件都不要动。
 *
 * 【怎么写】
 * 1. 每本词书以一行「词库名称：xxx」开头，接着是 5 列 markdown 表格：
 *    | 序号 | 单词·词组 | 音标 | 词性 | 释义 |
 *    | --- | --- | --- | --- | --- |
 * 2. 多本词书就往下接着写，每本都带自己的「词库名称：」行。
 * 3. 表后说明、页码、手写排除项照旧写在表格外面，网页会自动忽略。
 * 4. 新录入的内容追加在已有内容后面，不要删掉已有的词书。
 * 5. 内容里不要出现反引号、${ 、以及代码围栏（三个反引号），其它随便写。
 * 6. 文件保存为 UTF-8。
 *
 * 【格式参照】词库导入规范.md；网页「设置 → 导入规范 / 复制指令」里有可直接复制的指令。
 * 【状态检查】网页「设置 → 词库」会显示识别结果：「还没录入词库」= 文件是空的；
 *   「文件有内容但没识别到词库」= 格式没对上；「已识别 N 本 / M 词」= 正常。
 */
window.WF_MY_BOOKS_TEXT = `
词库名称：第八单元 商务会议 8.2.1（第 227 页）
| 序号 | 单词·词组 | 音标 | 词性 | 释义 |
| --- | --- | --- | --- | --- |
| 1 | active involvement | ※ /ˈæktɪv ɪnˈvɒlvmənt/ | 词组 | 积极参与 |
| 2 | debate | /dɪˈbeɪt/ | n. & vi. | 争论，辩论 |
| 3 | involve | /ɪnˈvɒlv/ | vt. | 包括，意味着 |
| 4 | in contrast | ※ /ɪn ˈkɒntrɑːst/ | 词组 | 形成对比，相反 |
| 5 | individual | /ˌɪndɪˈvɪdʒuəl/ | n. | 个人，个体 |
| 6 | perspective | /pəˈspektɪv/ | n. | 观点，看法 |
| 7 | evaluate | /ɪˈvæljueɪt/ | vt. | 评价，评估 |
| 8 | thoughtfully | /ˈθɔːtfəli/ | adv. | (认真) 思考地，仔细地 |
| 9 | explore | /ɪkˈsplɔː(r)/ | vt. | 探测，探究 |
| 10 | diverse | /daɪˈvɜːs/ | adj. | 不同的，变化多的 |
| 11 | draw out | ※ /drɔː aʊt/ | 词组 | 拟订 |
| 12 | chair | /tʃeə(r)/ | vt. | 担任(会议)主席/主持人 |
| 13 | chairperson | /ˈtʃeəpɜːsn/ | n. | 主席 |
| 14 | proceed | /prəˈsiːd/ | vi. | 进行，继续下去 |
| 15 | effectiveness | /ɪˈfektɪvnɪs/ | n. | 效力，效果 |
| 16 | endless | /ˈendləs/ | adj. | 无止境的，无穷的 |
| 17 | aimless | /ˈeɪmləs/ | adj. | 无目的的，没有目标的 |
| 18 | open and close a meeting | ※ /ˈəʊpən ənd kləʊz ə ˈmiːtɪŋ/ | 词组 | 开始和结束会议 |
| 19 | summarize | /ˈsʌməraɪz/ | vt. | 总结 |
| 20 | time | /taɪm/ | vt. | 定时，计时 |
| 21 | outcome | /ˈaʊtkʌm/ | n. | 结果，成果 |
| 22 | disruptor | /dɪsˈrʌptə(r)/ | n. | 破坏者，干扰者 |
| 23 | emphasize | /ˈemfəsaɪz/ | vt. | 强调，着重 |
| 24 | presentation | /ˌpreznˈteɪʃn/ | n. | 介绍，陈述 |
| 25 | ballot | /ˈbælət/ | n. | 选举票，投票 |
| 26 | passive | /ˈpæsɪv/ | adj. | 被动的 |
| 27 | minutes | /ˈmɪnɪts/ | n. | 备忘录，会议记录 |
| 28 | conference centre | ※ /ˈkɒnfərəns ˈsentə(r)/ | 词组 | 会议中心 |
| 29 | attentive | /əˈtentɪv/ | adj. | 注意的，专心的 |
| 30 | indispensable | /ˌɪndɪˈspensəbl/ | adj. | 不可缺少的，绝对必要的 |
| 31 | affect | /əˈfekt/ | vt. | 影响 |

说明：手写批注与涂改未收录（involve 行末的 in、time 条目上的笔迹）；词组音标前标 ※ 为补标；aimless 释义跨栏接续已合并。

词库名称：第三单元 职业选择 3.2.1（第 42–43 页）
| 序号 | 单词·词组 | 音标 | 词性 | 释义 |
| --- | --- | --- | --- | --- |
| 1 | competence | /ˈkɒmpɪtəns/ | n. | 能力；胜任 |
| 2 | fulfill one's dream | ※ /fʊlˈfɪl wʌnz driːm/ | 词组 | 实现梦想 |
| 3 | a sales target | ※ /ə ˈseɪlz ˈtɑːɡɪt/ | 词组 | 销售目标 |
| 4 | customer | /ˈkʌstəmə(r)/ | n. | 顾客；客户 |
| 5 | determination | /dɪˌtɜːmɪˈneɪʃn/ | n. | 决心；果断 |
| 6 | potential | /pəˈtenʃl/ | n. | 潜力；潜能 |
| 7 | determined | /dɪˈtɜːmɪnd/ | adj. | 坚定的；坚决的 |
| 8 | indication | /ˌɪndɪˈkeɪʃn/ | n. | 表明；象征 |
| 9 | look before you leap | ※ /lʊk bɪˈfɔː(r) juː liːp/ | 词组 | 三思而后行 |
| 10 | take ... into account | ※ /teɪk ... ˈɪntuː əˈkaʊnt/ | 词组 | 把……考虑在内 |
| 11 | the ultimate goal | ※ /ði ˈʌltɪmət ɡəʊl/ | 词组 | 最终目标 |
| 12 | overtime | /ˈəʊvətaɪm/ | n. | 加班 |
| 13 | uniform | /ˈjuːnɪfɔːm/ | n. | 制服；校服 |
| 14 | current | /ˈkʌrənt/ | adj. | 当前的 |
| 15 | compensation | /ˌkɒmpenˈseɪʃn/ | n. | 赔偿金，补偿金 |
| 16 | essential | /ɪˈsenʃl/ | adj. | 必不可少的；极其重要的 |
| 17 | ambition | /æmˈbɪʃn/ | n. | 追求的目标；抱负 |
| 18 | confidence | /ˈkɒnfɪdəns/ | n. | 自信心 |
| 19 | client | /ˈklaɪənt/ | n. | 委托人；当事人 |
| 20 | strive for | ※ /straɪv fɔː(r)/ | 词组 | 争取 |
| 21 | tenacity | /tɪˈnæsəti/ | n. | 坚韧；坚毅 |
| 22 | obstacle | /ˈɒbstəkl/ | n. | 障碍；阻碍 |
| 23 | feedback | /ˈfiːdbæk/ | n. | 反馈（的意见/信息） |
| 24 | apply to | ※ /əˈplaɪ tuː/ | 词组 | 适用于；运用 |
| 25 | enhance | /ɪnˈhɑːns/ | v. | 提高；增强 |
| 26 | relocation | /ˌriːləʊˈkeɪʃn/ | n. | 迁移；调动 |
| 27 | arise | /əˈraɪz/ | v. | 产生；出现 |
| 28 | qualification | /ˌkwɒlɪfɪˈkeɪʃn/ | n. | 资格；学历 |
| 29 | injury | /ˈɪndʒəri/ | n. | 伤害，损伤 |
| 30 | boost | /buːst/ | v. | 使增长；使兴旺 |
| 31 | cover | /ˈkʌvə(r)/ | v. | 足以支付；够付 |
| 32 | communicate with | ※ /kəˈmjuːnɪkeɪt wɪð/ | 词组 | 与……联系 |

说明：手写批注 8 处未收录；look before you leap 的释义按该成语本义补，书上该处中文为手写、未照抄；第 42 页 4 条、第 43 页 28 条跨页接续；词组音标前标 ※ 为补标。

词库名称：第八单元 参加展销会/展览会 8.3.1（第 233–234 页）
| 序号 | 单词·词组 | 音标 | 词性 | 释义 |
| --- | --- | --- | --- | --- |
| 1 | return | ※ /rɪˈtɜːn/ | n. | 利润，收益，回报 |
| 2 | advance research | ※ /ədˈvɑːns rɪˈsɜːtʃ/ | 词组 | 提前研究，事先研究 |
| 3 | limitation | /ˌlɪmɪˈteɪʃn/ | n. | 限制，局限性 |
| 4 | on display | ※ /ɒn dɪˈspleɪ/ | 词组 | 展出 |
| 5 | represent | /ˌreprɪˈzent/ | vt. | 代表，象征 |
| 6 | the latest product design | ※ /ðə ˈleɪtɪst ˈprɒdʌkt dɪˈzaɪn/ | 词组 | 最新的产品设计 |
| 7 | under wraps | ※ /ˈʌndə(r) ræps/ | 词组 | 受限制，受约束 |
| 8 | be rushed | ※ /bi rʌʃt/ | 词组 | 匆忙，赶时间 |
| 9 | negotiation | /nɪˌɡəʊʃiˈeɪʃn/ | n. | 商议，谈判 |
| 10 | circumstance | /ˈsɜːkəmstəns/ | n. | 环境，境况 |
| 11 | fax | /fæks/ | n. & vt. | 传真 |
| 12 | show operator | ※ /ʃəʊ ˈɒpəreɪtə(r)/ | 词组 | 展览经纪人 |
| 13 | particularly | /pəˈtɪkjələli/ | adv. | 特别，尤其 |
| 14 | at the start | ※ /æt ðə stɑːt/ | 词组 | 刚开始时 |
| 15 | international trade fair | ※ /ˌɪntəˈnæʃnəl treɪd feə(r)/ | 词组 | 国际贸易展销会 |
| 16 | domestic trade fair | ※ /dəˈmestɪk treɪd feə(r)/ | 词组 | 国内展览会 |
| 17 | fulfil | /fʊlˈfɪl/ | vt. | 履行，完成（计划等） |
| 18 | exporter | /ekˈspɔːtə/ | n. | 输出国，出口商 |
| 19 | come away with | ※ /kʌm əˈweɪ wɪð/ | 词组 | 带走 |
| 20 | booth | /buːθ/ | n. | 货摊，展棚 |
| 21 | money-consuming | ※ /ˈmʌni kənˈsjuːmɪŋ/ | 词组 | 耗钱的 |
| 22 | setting-up | ※ /ˈsetɪŋ ʌp/ | 词组 | 建立 |
| 23 | relatively | /ˈrelətɪvli/ | adv. | 相对地，相关地 |
| 24 | intended | /ɪnˈtendɪd/ | adj. | 有意的，计划中的 |
| 25 | interpreter | /ɪnˈtɜːprətə(r)/ | n. | 口译人员，翻译人员 |
| 26 | exhibitor | /ɪɡˈzɪbɪtə(r)/ | n. | 展出者，参展者，展出厂商 |
| 27 | strategy | /ˈstrætədʒi/ | n. | 策略，战略 |
| 28 | attendee | /ˌætenˈdiː/ | n. | 出席者，参加者，在场者 |
| 29 | photocopy | /ˈfəʊtəʊkɒpi/ | n. & vt. | 影印 |
| 30 | favourable | /ˈfeɪvərəbl/ | adj. | 有利的，顺利的 |
| 31 | stand location | ※ /stænd ləʊˈkeɪʃn/ | 词组 | 展位地点，摊位位置 |
| 32 | high-traffic | ※ /ˌhaɪ ˈtræfɪk/ | 词组 | 人流量大的，交通拥挤的 |

说明：单词表内无手写批注；正文处的划线与手指遮挡未计入。
说明：第 233 页 22 条、第 234 页 10 条跨页接续，合成一本词书；第二页页码按连续页推定。
说明：return 书上未印音标，按英式音标补；音标前标 ※ 者为补标。
`;
