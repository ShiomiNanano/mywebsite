const DEFAULT_BOOT={"owner": false, "content": {"status": "给你留了个靠窗的位置。", "restLabel": "我想在这里坐一会儿。", "restReply": "好呀，我也想发会儿呆。\n我们一起看看天空吧。", "recent": ["《绘空事》", "布置这个靠海的小站", ""], "warm": true, "tagline": "《绘空事》作者　·　日常存档", "bio": "嗨，我是 NanaNo，我在写一部长篇小说，叫《绘空事》。\n\n如果你从白日梦咖啡馆过来，应该已经见过潮見柒乃了。她是我写的角色。这里想留给我自己，写写生活里的小事，发些照片，偶尔也聊聊写小说的过程。", "site": "这里是我的个人站。想说的小事放在碎碎念，想留住的画面收进相册。想发呆时，在主页选「我想在这里坐一会儿」。点点天空，小鲸鱼就会游过去。左下角可以重播签名，天空会跟着你当地的时间变化。右下角的色块可以固定喜欢的天空，点「自动」就会重新跟随时间。\n\n想看《绘空事》，点「回咖啡馆」就好。", "greeting": "嗨，我是 NanaNo。想先聊点什么？", "whale": "摸到一只小鲸鱼！送你一颗像素爱心。", "choices": [{"label": "聊聊你自己？", "reply": "我是写《绘空事》的 NanaNo。今天先不讲小说，聊聊书页外的我吧。", "target": "bio"}, {"label": "最近在忙什么？", "reply": "在布置这个靠海的小房间。要是你也有空，就留下来陪我发会儿呆吧。", "target": "daily"}, {"label": "我有个问题。", "reply": "好呀，去提问箱聊聊吧。名字会藏起来，问题和回答大家都能看到。", "target": "ask"}], "daily": [{"date": "", "mood": "开心", "weather": "晴", "text": "把自己的签名放进开场，等最后一笔落下，再让它散成一小片像素。终于有地方放这些零零碎碎的小想法了。"}], "photos": [{"title": "小鲸鱼的第一张照片", "sky": 0, "description": "刚把小鲸鱼放上首页的时候，觉得它身边有点空。后来添了一颗小爱心，这张照片就留下来了。"}, {"title": "海边的晚霞", "sky": 1, "description": "落日还剩最后一点，屋顶下的窗户已经亮起来了。喜欢这两种光同时出现的时候。"}, {"title": "放晴以后", "sky": 2, "description": "把海和天都换成蓝色，给小站也放个晴天。"}], "ask": [{"question": "你和潮見柒乃是什么关系？", "answer": "她是我创造的角色。我是 NanaNo，写下她的故事的人。"}, {"question": "在哪儿可以读到《绘空事》？", "answer": "点右上角的「回咖啡馆」，就能去主站读了。"}]}};
let owner=false;

/* NanaNo · 潮光 | standalone canvas intro */
(function(){
'use strict';
const ink={"1":[[426,592,426,611,427,628,429,638,433,648,441,660,456,675,460,677,466,676,470,674,472,671,472,666,461,656,451,644,446,637,443,629,440,619,440,606,441,596,451,569,464,549,472,539,484,527,499,515,517,505,530,500,550,495,566,494,581,496,596,500,613,510,629,522,640,536,645,549,647,560,646,571,642,582,637,591,627,604,617,613,604,622,596,626,590,627,584,627,578,626,570,620,567,615,564,606,565,597,571,588,579,581,580,578,577,572,570,569,567,569,562,573,554,582,552,587,550,600,550,614,551,622,555,629,560,635,567,640,576,641,595,641,606,639,615,636,630,625,641,615,650,602,655,594,659,582,661,570,661,559,660,546,657,535,653,525,643,512,644,509,646,509,658,511,676,519,696,532,702,537,708,544,714,556,715,568,713,580,706,592,706,595,709,602,715,605,719,603,725,594,728,584,729,575,729,563,728,550,726,541,720,532,720,530,721,530,729,531,743,536,763,549,771,558,777,570,780,582,779,592,775,600,775,604,778,611,784,614,786,614,788,612,793,602,794,593,794,576,793,569,790,558,784,547,779,540,779,539,787,537,803,536,815,536,830,538,843,542,853,546,871,556,881,564,896,580,900,587,905,599,906,606,906,612,897,634,883,652,863,666,851,671,841,673,837,673,832,670,827,671,824,673,821,679,821,683,825,685,837,686,859,685,874,679,884,674,897,662,909,647,918,626,919,617,919,603,918,588,912,573,898,556,891,549,876,539,858,530,840,525,823,523,789,523,764,525,759,525,747,520,732,516,698,512,687,505,676,500,667,497,650,496,625,496,606,487,590,482,577,481,548,481,530,483,519,487,504,493,484,505,467,518,453,533,444,547,438,557,430,577]],"2":[[1590,529,1590,544,1603,544,1603,529]],"3":[[1009,583,1022,625,1024,627,1028,629,1046,633,1045,635,1033,639,1031,642,1028,673,1027,679,1015,661,1011,659,1004,658,999,658,987,668,984,668,984,667,988,660,994,652,994,648,993,644,991,640,987,636,982,634,971,631,969,630,971,628,979,626,998,623,1001,620,1003,613,1007,585],[1003,546,1000,547,997,550,992,586,989,602,986,607,981,610,937,621,935,626,935,632,937,636,956,644,971,647,974,648,973,652,965,666,957,685,958,690,961,694,969,697,973,697,1002,678,1004,678,1025,709,1028,711,1030,711,1033,710,1037,705,1040,697,1042,686,1043,657,1044,653,1053,649,1081,642,1084,638,1084,631,1082,626,1080,625,1041,616,1036,614,1033,609,1020,564,1014,548,1012,547]],"4":[[1247,573,1268,579,1286,589,1296,597,1305,606,1311,615,1317,624,1321,633,1325,649,1326,667,1324,686,1314,710,1303,726,1296,734,1273,752,1257,760,1236,766,1221,767,1201,766,1184,760,1174,756,1165,750,1153,740,1141,728,1131,711,1125,691,1124,673,1126,654,1136,630,1146,615,1157,603,1176,588,1194,579,1212,574,1230,572],[1277,565,1255,560,1226,559,1204,560,1183,566,1165,575,1150,586,1133,603,1122,620,1114,640,1111,654,1111,670,1111,697,1115,715,1119,725,1125,736,1131,744,1145,757,1162,769,1180,776,1198,780,1234,780,1245,779,1255,777,1273,771,1284,765,1294,758,1310,744,1327,722,1336,700,1340,680,1340,654,1339,639,1336,628,1329,611,1318,595,1301,579,1291,572]],"5":[[1585,569,1582,569,1580,572,1570,599,1563,602,1548,605,1541,608,1538,611,1541,614,1560,618,1564,620,1550,653,1552,659,1554,663,1560,666,1562,665,1564,663,1582,622,1588,619,1611,616,1616,614,1618,611,1618,608,1614,606,1596,603,1589,601,1588,597,1594,578,1591,572]],"6":[[347,569,345,570,343,574,343,581,343,586,347,588,354,588,355,587,357,582,358,571,355,569]],"7":[[1501,598,1501,611,1514,611,1517,610,1517,597,1504,597]],"8":[[1239,604,1236,607,1237,610,1239,612,1253,618,1259,623,1265,630,1270,638,1276,656,1278,658,1281,658,1285,656,1287,653,1288,649,1288,644,1282,624,1275,615,1265,605,1254,601,1249,601,1244,602]],"9":[[401,602,399,605,398,611,400,614,405,615,411,615,413,608,412,604,407,602]],"10":[[356,604,354,605,351,616,349,619,327,624,326,627,325,635,328,637,337,638,349,637,352,638,353,640,356,658,359,662,365,663,367,662,369,658,369,633,371,631,387,626,390,621,390,616,389,614,385,612,379,612,370,614,369,612,367,607,365,605]],"11":[[1632,605,1632,618,1635,619,1648,619,1648,606,1645,605]],"12":[[296,626,294,631,294,639,295,640,304,642,307,641,308,637,307,631,302,627]],"13":[[1732,722,1729,719,1723,717,1697,720,1658,727,1623,737,1591,750,1576,759,1546,778,1533,788,1532,784,1529,748,1524,725,1513,699,1505,682,1489,657,1480,644,1471,634,1459,627,1452,625,1445,626,1442,631,1428,658,1421,676,1418,688,1417,698,1417,733,1420,748,1425,762,1438,795,1446,810,1462,835,1445,844,1406,861,1387,867,1351,877,1306,885,1302,887,1300,890,1303,893,1310,895,1320,895,1340,894,1363,890,1385,885,1415,875,1459,856,1476,848,1489,839,1489,836,1488,833,1485,830,1474,821,1467,812,1458,797,1451,782,1439,753,1433,737,1431,725,1430,715,1430,706,1434,686,1442,668,1452,648,1454,646,1460,649,1466,655,1480,674,1497,704,1509,732,1514,749,1517,771,1515,813,1516,817,1517,819,1520,820,1527,821,1529,820,1533,813,1544,802,1560,789,1578,777,1605,763,1633,751,1668,741,1705,735,1708,735,1708,738,1699,757,1683,784,1666,805,1656,815,1629,836,1619,841,1598,850,1582,854,1570,856,1552,855,1543,854,1528,849,1525,849,1521,851,1518,857,1514,879,1510,890,1496,924,1485,944,1470,968,1458,985,1441,1004,1421,1024,1396,1047,1356,1077,1314,1102,1298,1110,1265,1124,1234,1131,1232,1133,1231,1135,1234,1139,1240,1141,1247,1142,1256,1142,1276,1137,1302,1126,1326,1115,1356,1097,1385,1078,1407,1061,1425,1046,1448,1023,1466,1004,1483,980,1503,948,1511,931,1523,903,1532,869,1534,867,1555,869,1579,870,1597,867,1606,865,1631,855,1646,846,1666,830,1674,822,1695,797,1711,769,1723,745,1733,732,1734,728]],"14":[[360,666,359,679,372,680,373,667]],"15":[[1541,670,1541,683,1556,683,1556,670]],"16":[[1268,683,1268,696,1281,696,1281,683]],"17":[[422,702,406,709,395,718,386,721,381,727,379,738,378,785,380,830,384,855,400,911,406,930,416,952,431,983,449,1013,473,1046,487,1063,507,1083,528,1097,541,1102,546,1102,552,1099,555,1096,555,1091,539,1083,523,1073,512,1063,495,1046,471,1015,458,995,445,973,428,938,419,918,410,890,400,856,396,837,393,817,392,798,392,763,394,754,396,753,399,754,447,788,475,811,494,831,515,855,549,901,572,938,576,939,582,936,584,933,585,930,584,925,562,889,521,834,487,798,446,766,407,739,406,736,408,731,420,721,438,714,459,711,493,711,541,718,587,727,639,743,682,761,687,760,691,757,693,754,693,749,689,746,656,732,635,725,586,711,548,704,510,699,480,698,443,698]],"18":[[817,710,811,709,805,710,796,716,766,748,748,771,714,818,692,854,681,873,658,919,637,970,612,1043,602,1080,593,1129,587,1173,587,1185,588,1193,590,1201,593,1203,596,1200,598,1194,610,1117,614,1096,622,1064,633,1030,649,983,671,931,689,895,705,866,737,815,761,782,775,765,795,744,801,738,802,740,802,745,794,797,789,837,787,875,786,921,786,960,788,1002,793,1063,797,1090,803,1111,807,1119,815,1126,822,1127,844,1127,851,1123,859,1114,870,1095,885,1056,894,1026,901,994,905,969,912,902,912,847,911,804,909,797,906,794,903,794,899,796,897,799,896,802,898,820,899,836,899,865,898,899,892,961,886,995,881,1015,864,1065,850,1096,840,1110,834,1113,829,1113,825,1112,822,1108,816,1101,813,1090,809,1073,802,1010,799,950,799,911,802,856,809,795,820,734,820,718,819,713]],"19":[[1064,779,1066,782,1069,812,1071,817,1084,822,1099,826,1101,827,1098,829,1077,836,1067,843,1063,853,1061,873,1059,877,1050,841,1047,835,1043,834,1023,832,1020,830,1023,829,1035,825,1047,828,1050,827,1052,825,1059,795],[1067,733,1065,735,1057,749,1048,776,1042,803,1040,806,1024,812,1010,816,979,821,975,823,972,826,970,832,971,834,974,836,996,843,1029,847,1035,849,1037,853,1052,908,1058,924,1062,927,1065,927,1068,925,1071,919,1073,907,1076,867,1077,861,1080,855,1088,849,1130,835,1132,833,1133,828,1133,821,1130,817,1096,809,1089,807,1084,803,1082,800,1081,790,1077,744,1075,740,1073,736,1070,733]],"20":[[1345,777,1348,779,1351,787,1348,795,1343,796,1339,794,1338,788,1339,785],[1352,762,1343,764,1329,770,1325,774,1324,785,1324,800,1326,805,1331,810,1342,811,1353,811,1359,808,1363,803,1365,797,1365,789,1364,774,1362,768,1357,763]],"21":[[1783,779,1786,781,1788,785,1789,792,1788,795,1782,802,1776,803,1770,800,1766,797,1765,791,1765,785,1766,783,1769,781],[1760,764,1754,770,1751,777,1751,798,1752,804,1753,808,1759,814,1768,817,1784,817,1793,815,1801,806,1803,801,1803,782,1802,776,1800,771,1796,766,1790,765,1771,763,1763,763]],"22":[[295,849,291,852,289,857,288,861,288,868,290,878,301,906,308,931,282,964,273,972,272,975,273,978,279,983,284,984,319,967,321,967,336,983,366,1022,379,1035,384,1036,387,1035,392,1029,393,1026,393,1022,375,995,364,975,357,957,358,949,361,940,375,917,375,913,374,910,371,907,362,904,358,904,348,909,344,908,334,897,318,871,302,849,300,848]],"23":[[1816,892,1812,885,1803,876,1796,870,1786,864,1771,860,1747,859,1737,860,1723,863,1704,874,1701,873,1692,872,1675,872,1662,875,1643,883,1629,880,1608,880,1585,885,1569,893,1562,898,1560,903,1561,909,1562,911,1567,913,1571,913,1586,903,1599,898,1620,893,1624,894,1627,896,1627,897,1616,913,1613,922,1612,933,1612,942,1613,945,1615,947,1618,947,1621,946,1624,944,1626,938,1626,930,1631,920,1635,914,1647,903,1656,896,1675,888,1685,886,1691,886,1691,887,1684,897,1678,907,1674,921,1671,939,1671,959,1674,970,1681,980,1691,988,1702,990,1710,988,1712,986,1713,983,1713,981,1711,979,1700,974,1693,967,1687,958,1685,946,1685,937,1687,929,1694,914,1699,905,1703,899,1713,890,1723,882,1737,876,1752,873,1760,873,1769,875,1781,881,1793,891,1801,901,1806,913,1808,925,1808,944,1807,954,1802,972,1791,998,1782,1013,1760,1040,1730,1070,1689,1105,1654,1131,1622,1151,1592,1166,1563,1177,1526,1187,1501,1191,1471,1191,1421,1186,1381,1185,1349,1185,1321,1189,1294,1195,1277,1202,1265,1209,1255,1216,1254,1222,1256,1228,1258,1229,1265,1229,1283,1219,1296,1212,1307,1208,1330,1203,1351,1200,1406,1199,1489,1205,1508,1205,1527,1203,1548,1198,1578,1189,1620,1172,1646,1157,1694,1123,1729,1095,1768,1057,1785,1038,1797,1021,1802,1012,1814,985,1821,957,1822,942,1822,913,1819,900]],"24":[[1386,927,1393,928,1405,934,1415,946,1417,952,1416,960,1408,969,1401,975,1391,978,1382,977,1367,969,1363,964,1361,956,1361,950,1363,944,1369,935,1377,929],[1364,917,1358,922,1352,929,1348,939,1348,951,1348,969,1353,982,1358,986,1366,989,1388,992,1398,992,1405,991,1413,988,1419,984,1428,973,1431,965,1431,956,1431,941,1429,936,1426,930,1416,921,1410,917,1401,914,1390,913,1378,913,1372,914]],"25":[[1160,958,1166,961,1170,967,1175,977,1175,983,1161,1007,1156,1013,1144,1025,1136,1028,1133,1028,1126,1023,1123,1011,1123,1004,1127,988,1132,978,1143,963,1153,957],[1326,934,1323,931,1320,932,1318,935,1312,970,1309,982,1303,995,1290,1011,1287,1014,1282,1015,1280,1015,1278,1013,1270,994,1268,979,1267,965,1267,956,1271,942,1270,938,1268,935,1264,933,1253,932,1250,933,1243,938,1236,947,1229,958,1221,973,1211,1000,1205,1004,1199,1006,1193,1005,1190,1001,1190,997,1191,982,1190,971,1188,965,1179,950,1173,945,1170,944,1152,944,1139,945,1132,950,1123,960,1118,967,1113,981,1110,994,1110,1014,1110,1024,1113,1033,1117,1039,1122,1041,1132,1042,1142,1042,1147,1041,1155,1038,1164,1032,1177,1015,1184,1019,1197,1021,1202,1023,1202,1026,1192,1063,1188,1087,1188,1099,1189,1109,1192,1111,1197,1110,1200,1108,1203,1102,1202,1092,1203,1083,1211,1050,1218,1028,1224,1013,1234,1004,1238,998,1239,991,1238,979,1242,969,1246,962,1251,957,1251,958,1257,1004,1261,1017,1265,1026,1269,1029,1275,1030,1284,1030,1294,1029,1301,1026,1310,1016,1316,1007,1323,991,1327,976,1330,953,1328,940]],"26":[[1579,978,1578,982,1569,1004,1567,1012,1561,1025,1560,1030,1562,1032,1582,1043,1583,1044,1580,1045,1563,1048,1554,1053,1543,1079,1540,1051,1536,1046,1536,1032,1530,1027,1511,1016,1510,1014,1521,1014,1539,1017,1547,1017,1558,1006,1574,982],[1598,939,1592,938,1589,938,1583,943,1555,981,1539,1000,1531,1001,1488,999,1484,1000,1481,1002,1480,1005,1480,1011,1483,1017,1492,1024,1512,1035,1513,1038,1466,1064,1464,1070,1464,1075,1468,1078,1480,1078,1492,1075,1522,1065,1525,1066,1527,1071,1528,1107,1529,1122,1532,1130,1537,1133,1542,1134,1545,1131,1556,1090,1564,1069,1566,1067,1571,1063,1577,1061,1617,1056,1619,1055,1621,1052,1621,1044,1618,1041,1591,1029,1582,1024,1581,1022,1582,1015,1603,961,1604,945,1601,940]],"27":[[1097,976,1095,973,1092,972,1074,972,1068,973,1059,979,1052,973,1049,971,1046,971,1043,972,1038,982,1028,1021,1026,1027,1015,1033,1007,1043,1002,1046,995,1049,990,1049,987,1046,986,1043,986,1033,987,1023,985,1016,983,1012,980,1010,975,1010,973,1012,965,1033,959,1045,952,1057,938,1070,929,1073,926,1072,923,1067,921,1054,923,1037,930,1021,935,1013,940,1009,958,1005,963,1003,965,1000,965,997,963,995,959,994,939,994,930,995,924,1000,918,1007,912,1021,910,1028,908,1043,908,1058,909,1073,912,1082,915,1086,920,1087,931,1087,942,1086,949,1083,954,1079,965,1069,972,1057,974,1057,978,1062,981,1063,1002,1063,1008,1062,1019,1056,1023,1052,1032,1053,1037,1052,1039,1050,1052,1018,1060,1004,1072,992,1079,987,1083,987,1086,993,1088,1028,1090,1034,1093,1037,1096,1035,1098,1031,1100,1018,1100,990,1099,981]],"28":[[660,1036,658,1039,658,1046,662,1056,673,1068,703,1098,727,1119,753,1137,787,1158,801,1164,813,1167,820,1165,823,1163,825,1159,825,1156,823,1154,810,1150,797,1144,774,1130,755,1118,732,1100,707,1077,685,1056,670,1036,663,1034]],"29":[[444,1110,448,1111,453,1116,454,1123,453,1128,452,1129,447,1127,444,1119,443,1114],[430,1096,428,1104,428,1119,429,1126,434,1138,437,1142,443,1145,454,1145,462,1144,467,1138,468,1130,468,1114,466,1104,459,1098,452,1095,439,1095]],"30":[[636,1175,636,1182,637,1195,660,1249,667,1264,685,1294,695,1309,704,1320,713,1329,716,1331,730,1331,734,1329,736,1325,737,1313,740,1266,743,1242,745,1211,746,1206,750,1205,766,1208,787,1210,851,1210,877,1209,927,1203,931,1204,936,1211,957,1230,962,1235,1004,1271,1044,1299,1078,1317,1108,1330,1131,1337,1161,1345,1181,1348,1208,1350,1230,1350,1241,1347,1247,1341,1247,1325,1245,1317,1219,1283,1188,1235,1173,1208,1148,1157,1145,1155,1140,1156,1137,1158,1134,1165,1134,1168,1166,1231,1179,1253,1206,1294,1231,1327,1231,1330,1231,1332,1227,1335,1215,1337,1200,1336,1174,1332,1145,1325,1117,1316,1090,1304,1055,1286,1019,1261,999,1245,997,1241,974,1223,935,1184,917,1164,900,1141,896,1137,892,1136,888,1136,886,1140,886,1151,898,1169,909,1181,914,1185,914,1187,913,1189,893,1192,853,1197,818,1197,782,1195,752,1190,724,1182,689,1167,677,1161,673,1159,659,1160,650,1161,642,1164,638,1169]],"31":[[1414,1280,1413,1281,1406,1284,1395,1287,1389,1287,1387,1285,1389,1283,1398,1280,1407,1279],[1254,1276,1257,1283,1260,1285,1265,1286,1287,1270,1299,1263,1335,1248,1355,1242,1373,1239,1384,1238,1394,1238,1407,1242,1417,1249,1423,1256,1425,1262,1420,1264,1388,1267,1376,1271,1370,1274,1369,1277,1368,1290,1369,1296,1375,1299,1388,1300,1404,1300,1413,1299,1423,1295,1434,1288,1437,1284,1441,1282,1503,1279,1518,1277,1549,1268,1562,1261,1569,1256,1569,1253,1566,1247,1563,1245,1557,1244,1538,1254,1522,1260,1503,1264,1481,1267,1453,1267,1447,1266,1443,1263,1441,1261,1438,1249,1433,1241,1429,1236,1419,1229,1412,1227,1405,1225,1391,1225,1366,1225,1334,1232,1322,1236,1290,1249,1275,1257,1258,1269,1254,1273]],"32":[[989,1293,986,1290,982,1288,978,1287,971,1287,959,1292,935,1305,914,1318,894,1332,876,1347,850,1373,840,1387,840,1390,841,1393,843,1396,847,1398,852,1398,862,1385,887,1361,910,1342,926,1331,947,1318,971,1305,988,1299,989,1296]],"33":[[1032,1334,1029,1331,1026,1329,1020,1327,1012,1329,995,1336,959,1355,947,1363,927,1379,926,1381,927,1386,932,1391,935,1392,939,1392,964,1372,1007,1349,1031,1340,1032,1337]]};
const {sin,cos,exp,pow,sqrt,PI,min,max,floor,abs}=Math, tau=2*PI;
const clamp=x=>min(1,max(0,x)), smooth=x=>(x=clamp(x),x*x*(3-2*x)), step=(t,a,b)=>smooth((t-a)/(b-a)), out=x=>1-(1-clamp(x))**3;
function surface(w,h){
 const el=document.createElement('canvas');el.width=w;el.height=h;return el.getContext('2d')
}
function makeScene(canvas){
 // The two tints come from the sky and its warm highlights.
 const [blue,star]=[
  ['#9fbafb','#ffda92'],
  ['#c6caff','#ffe0a4'],
  ['#a2d9ff','#fff1ad']
 ][palette];
 const c=canvas.getContext('2d');
 let W,H,L;
 function resize(w,h){
  W=canvas.width=w;H=canvas.height=h;L=min(W*.84,H*.97,max(W*.5,H*.73));
  
 }
 const parts=[];
 function line(id,a,b,w,...points){
  let s=0,ds=[0];for(let i=2;i<points.length;i+=2){s+=Math.hypot(points[i]-points[i-2],points[i+1]-points[i-1]);ds.push(s)}
  parts.push({id,a,b,w,points,ds,s})
 }
 // Whale, from rostrum to fluke
 line(17,.06,.72,59,557,1100,509,1073,467,1025,420,943,391,855,384,743,407,715,463,701,568,716,702,758)
 line(17,.45,.79,48,390,735,467,793,526,857,583,943)
 line(28,.39,.77,49,650,1027,701,1082,772,1138,842,1167)
 line(30,.28,.86,135,630,1161,682,1226,719,1312,699,1178,777,1204,936,1196)
 line(30,.63,1.26,57,887,1129,915,1187,1039,1288,1153,1337,1241,1342,1229,1306,1133,1150)
 line(13,.56,1.38,56,1214,1142,1282,1129,1387,1070,1458,1001,1509,924,1526,855,1583,863,1632,849,1683,807,1726,727,1627,744,1559,783,1518,815)
 line(13,.78,1.49,55,1286,888,1353,886,1424,858,1479,834,1441,775,1420,712,1429,664,1454,631,1500,690,1522,754,1523,818)
 // Original NanaNo strokes
 line(18,.36,1.08,43,591,1221,598,1137,617,1042,649,953,692,867,754,773,814,709,799,815,793,938,801,1060,812,1103,833,1120,853,1103,878,1046,900,949,908,847,898,786)
 line(27,1.045,1.36,44,974,1001,952,996,926,1008,915,1042,922,1082,955,1064,978,1014,984,1051,1011,1058,1033,1041,1050,961,1043,1044,1068,990,1090,979,1093,1049)
 line(25,1.32,1.7,45,1183,970,1160,947,1137,960,1114,1009,1125,1039,1154,1023,1186,969,1183,1008,1214,1016,1193,1113,1203,1023,1232,954,1259,933,1263,991,1279,1024,1309,1003,1321,957,1325,915)
 line(24,1.67,1.88,42,1406,926,1376,917,1352,947,1364,978,1402,985,1427,961,1410,926,1380,917)
 // Curling foam
 line(1,.72,1.34,52,477,680,441,649,431,598,457,554,497,509,562,486,618,506,650,539,655,574,634,610,592,637,562,626,553,598,578,567)
 line(1,1.02,1.32,50,614,503,666,502,713,538,726,572,707,608)
 line(1,1.12,1.43,49,695,520,742,527,780,552,790,589,775,620)
 line(1,1.21,1.63,50,759,537,812,526,882,546,911,592,907,633,872,671,820,683)
 line(23,1.13,1.96,60,1245,1235,1297,1201,1366,1192,1512,1201,1608,1171,1736,1082,1799,1000,1819,930,1796,879,1751,865,1712,879,1683,924,1681,964,1717,991)
 line(23,1.75,1.99,47,1710,878,1655,887,1627,910,1618,962)
 line(23,1.83,2.07,42,1642,889,1590,891,1550,911)
 line(31,1.5,2.08,52,1241,1294,1315,1248,1382,1230,1427,1244,1428,1280,1375,1297,1380,1279,1434,1270,1509,1269,1578,1245)
 line(32,.86,1.24,47,821,1411,879,1349,1001,1281)
 line(33,1.04,1.35,49,913,1406,981,1351,1048,1323)
 const groups=[
  [[22],334,944,.58],[[6,9,10,12,14],358,629,1.12],
  [[3],1013,636,1.58],[[19],1050,829,1.34],[[26],1549,1031,1.86],[[2,5,7,11,15],1577,620,2.04],
  [[29],449,1119,.9,1],[[4,8,16],1226,669,1.29,1],[[20],1346,786,1.53,1],[[21],1777,790,1.79,1]
 ];
 const ART_S=.5,art=surface(940,620);
 const sx=107,sy=319;
 function warp(id,x,y,t){
  if(id===13){
   let f=clamp((x-1290)/245),h=clamp((1130-y)/300),a=.27*sin(5.1*t+.3)*exp(-max(0,t-1)*1.15)+.036*sin(4.5*t);
   y+=f*h*a*(x-1260);x-=f*h*a*(y-827)
  }
  if(id===30){
   let a=.146*sin(5.5*t-.5)*exp(-max(0,t-1)*1.1)+.047*sin(4*t);
   y+=a*max(0,x-947);x-=a*max(0,y-1170)*step(x,905,1040)
  }
  if(id===23||id===31||id===32||id===33||id===1){
   let a=t*4.3-x*.011;
   x+=(id===1?5:10)*sin(a);y+=(id===1?7:11)*cos(a*.8)+(id>=32?13:0)
  }
  return [x,y]
 }
 function contour(ctx,id,t){
  ctx.beginPath();
  for(let p of ink[id]){
   for(let j=0;j<p.length;j+=2){
    let [x,y]=warp(id,p[j],p[j+1],t);
    if(j)ctx.lineTo(x,y);else ctx.moveTo(x,y)
   }
   ctx.closePath()
  }
 }
 function trace(ctx,part,t,p){
  let {id,points:q,ds,s}=part,x=q[0],y=q[1];ctx.beginPath();ctx.moveTo(...warp(id,x,y,t));
  for(let i=1;i<ds.length;i++){
   let k=clamp((s*p-ds[i-1])/(ds[i]-ds[i-1]));
   x+=(q[i*2]-x)*k;y+=(q[i*2+1]-y)*k;ctx.lineTo(...warp(id,x,y,t));if(k<1)break
  }
  return warp(id,x,y,t)
 }
 function logo(t){
  const a=art;a.setTransform(ART_S,0,0,ART_S,-sx*ART_S,-sy*ART_S);a.clearRect(sx,sy,1880,1240);
  const body=blue,seaFoam=blue,pen=blue;
  const finished=new Set();
  for(let part of parts){
   let {id,a:start,b:end,w}=part;
   if(t<start||finished.has(id))continue;
   let p=clamp((t-start)/(end-start));p=.63*p+.37*smooth(p);
   let name=[18,24,25,27].includes(id);
   let style=name?pen:([1,23,31,32,33].includes(id)?seaFoam:body);
   a.save();contour(a,id,t);
   if(parts.every(v=>v.id!==id||t>=v.b)){
    a.fillStyle=style;a.fill('evenodd');finished.add(id)
   }else{
    a.clip('evenodd');a.strokeStyle=style;a.lineWidth=w;a.lineCap='round';a.lineJoin='round';
    trace(a,part,t,p);a.stroke()
   }
   a.restore()
  }
  for(let [ids,x,y,start,isBubble] of groups){
   let dt=t-start;if(dt<0)continue;
   let f=out(dt/.41),pop=1-exp(-dt*7.7)*cos(dt*10.6);
   let zoom=isBubble?f:pop*(1+.032*sin(dt*5));
   let rise=isBubble?(1-f)*154-12*sin(dt*3-1):0;
   a.save();a.translate(x,y+rise);a.scale(zoom,zoom);a.rotate(isBubble?.08*sin(t*3):-.73*(1-f)+.075*sin(5*dt));
   a.translate(-x,-y);
   a.fillStyle=isBubble?blue:star;
   for(let id of ids){contour(a,id,t);a.fill('evenodd')}

   a.restore()
  }
  c.save();
  let ascent=out(t/1.68);
  const scale=L/1554*(.67+.33*ascent+.012*sin((t-1.3)*2.3));
  c.translate(W/2+L*(.075*(1-ascent)+.006*cos(2*t)),H/2+L*(.236*(1-ascent)+.011*sin(2.66*t-.05)));
  c.rotate(.145*(1-ascent)+.016*sin(2*t+.57));c.scale(scale,scale);c.translate(-1047,-942);
  c.imageSmoothingQuality='medium';c.drawImage(a.canvas,sx,sy,1880,1240);
  c.restore()
 }
 function draw(t){
   c.clearRect(0,0,W,H);logo(t)
 }
 return {resize,draw}
}
window.makeSignature=makeScene;
const paths=Object.values(ink).map(group=>group.map(p=>'M'+p.join(' ')+'Z').join(''));
document.querySelector('#mark').innerHTML=paths.map(p=>'<path fill-rule="evenodd" d="'+p+'"/>').join('');
})();

// Static pixel landscape. Redraw on layout / palette changes only.
const skyNames=['星夜','晚霞','晴空'];
const paints=[
 ['#121835','#303164','#6f64a3','#e097b0','#ffc39a','#756aa1','#514c88','#3d3b72','#242752','#151936','#ffd19c','#fff1ba','#827aac'],
 ['#342251','#8d486e','#dc7878','#ffb079','#ffeaaa','#d67271','#954966','#69375e','#432552','#251a3b','#ffd891','#ffdc90','#ee9180'],
 ['#17427a','#3279b7','#69badd','#bde5e7','#ffe6be','#d0ebea','#91c8de','#5c96be','#345981','#1b3455','#ffdcac','#ffedbe','#cde5e9']
];
const land=document.getElementById('land');
const stars=document.getElementById('stars');
let palette=0;
function seeded(k){return ()=>((k=(Math.imul(k,1664525)+1013904223)>>>0)/4294967296)}
function skyline(c,w,h,theme,details){
 const colors=paints[theme],rand=seeded(717);
 function fill(col,x,y,dx,dy){
  c.fillStyle=colors[col]||col;c.fillRect(Math.round(x),Math.round(y),Math.ceil(dx),Math.ceil(dy))
 }
 const grad=c.createLinearGradient(0,0,0,h);
 [0,.42,.7,.91,1].forEach((v,i)=>grad.addColorStop(v,colors[i]));
 fill(grad,0,0,w,h);
 const mx=Math.round(w*.881),my=Math.round(h*.191);
 const radius=Math.max(6,Math.round(Math.min(w,h)*.046));
 const halo=c.createRadialGradient(mx,my,radius*.4,mx,my,radius*3.2);
 halo.addColorStop(0,colors[11]+'32');halo.addColorStop(1,colors[11]+'00');
 fill(halo,0,0,w,h);
 for(let y=-radius;y<=radius;y++)for(let x=-radius;x<=radius;x++){
   if(Math.hypot(x,y)<=radius&&(theme!==0||Math.hypot(x-radius*.41,y+radius*.31)>radius*.94))fill(11,mx+x,my+y,1,1)
 }
 // A stepped rim of clouds, bright on top.
 function clouds(yBase,scale,top,tint){
  const peaks=[];
  for(let x=-15;x<w+30;x+=3+rand()*scale)peaks.push([x,scale*(.45+rand()*1.45),rand()*.55]);
  for(let x=0;x<w;x++){
   let high=0;
   for(const [px,r,t] of peaks)if(Math.abs(x-px)<r) high=Math.max(high,Math.sqrt(r*r-(x-px)**2)*(t+.43));
   const y=h*yBase-high-Math.pow(Math.abs(x/w-.5)*2,3)*h*.115;
   fill(top,x,y,1,h);
   fill(tint,x,y+1+Math.floor(high*.25),1,h);
  }
 }
 c.globalAlpha=.76;clouds(.94,Math.min(h,w)*.069,12,5);
 c.globalAlpha=.8;clouds(.98,Math.min(h,w)*.084,5,6);
 c.globalAlpha=1;
 // Far side of the bay.
 for(let x=0;x<w;x++){
  const y=h*(.892+.016*Math.sin(x*.098)+.026*Math.cos(x*.029)-.091*Math.pow(Math.abs(x/w-.5)*2,3));
  fill(7,x,y,1,h);
 }
 for(let x=0;x<w;x+=Math.floor(3+rand()*7)){
  const y=h*(.92-rand()*.055-.061*Math.abs(x/w-.5)*2);
  fill(8,x,y,6+rand()*6,h);
  if(rand()<.52)fill(10,x+2,y+2,1,1)
 }
 const shore=Math.floor(h*.929);
 fill(7,0,shore,w,h-shore);
 for(let i=0;i<200;i++){
  c.globalAlpha=.2+rand()*.35;fill(i%9?8:10,rand()*w,shore+rand()*(h-shore),rand()*8,1)
 }
 c.globalAlpha=1;
 // A few nearer roofs on each bank, with aerials and warm windows.
 for(let left of [true,false]){
  const limit=w*(left ? .247 : .196);
  for(let u=-6;u<limit;){
   let width=8+Math.floor(rand()*11),x=left?u:w-u-width;
   let top=h*(.948-(.05+rand()*.10)*(1-u/limit));
   fill(9,x,top,width,h);
   const flat=rand()>.5;
   if(details&&left&&u>=0){
    const rank=top-(flat?0:width*.5);
    if(!details.roof||rank<details.roof.rank)details.roof={x,top,width,flat,rank}
   }
   if(flat){
    fill(9,x+2,top-3,3,3);
    fill(9,x+4,top-9,1,7);fill(9,x+1,top-7,6,1)
   }else for(let j=1;j<width/2;j++)fill(9,x+j-1,top-j,width-2*j+2,2);
   for(let yy=top+3;yy<h*.952;yy+=4)for(let j=2;j<width-2;j+=4)if(rand()<.47){
    const lit=rand()<.69;
    if(details&&lit)details.windows.push([x+j,yy]);
    fill(lit&&theme!==2&&!details?10:8,x+j,yy,2,2)
   }
   u+=width-1
  }
 }
}
let skylineDetails;
function paint(){
 const k=Math.max(2.6,Math.min(innerWidth/330,innerHeight/189));
 const w=land.width=Math.round(land.clientWidth/k),h=land.height=Math.round(land.clientHeight/k);
 skylineDetails={windows:[]};
 if(w&&h){
  skyline(land.getContext('2d'),w,h,palette,skylineDetails);
  drawWorld()
 }
}
// Use the visitor's local civil time. No geolocation, network or server clock.
const skyKey='nnp-sky-mode';
const autoSky=document.querySelector('#autoSky');
const swatches=Array.from(document.querySelectorAll('#themes button'));
let skyMode='auto',skyTimer,skyFade;
function localSky(date){
 const hour=date.getHours();
 return hour<6||hour>=19?0:hour>=17?1:2
}
function applySky(n,animate){
 if(animate&&n!==palette&&!reduced.matches&&!document.hidden&&land.animate){
  const duration=skyMode==='auto'?1350:460;
  stars.style.transition='opacity '+duration+'ms ease-in-out';
  const layer=document.createElement('canvas');
  layer.className='sky-fade';
  layer.width=land.width;layer.height=land.height;
  const ctx=layer.getContext('2d');
  ctx.drawImage(land,0,0);
  ctx.drawImage(weatherLayer,0,0);
  // A second click should start from the sky currently visible.
  if(skyFade){
   ctx.globalAlpha=Number(getComputedStyle(skyFade).opacity);
   ctx.drawImage(skyFade,0,0,land.width,land.height);
   skyFade.remove()
  }
  weatherLayer.after(layer);skyFade=layer;
  const a=layer.animate([{opacity:1},{opacity:0}],{duration,easing:'ease-in-out',fill:'forwards'});
  a.onfinish=a.oncancel=()=>{layer.remove();if(skyFade===layer)skyFade=null}
 }
 if(!animate||n!==palette){
  palette=n;document.body.dataset.sky=n;paint();
  document.querySelector('#sky-name').textContent=skyNames[n];
  swatches.forEach((el,i)=>el.setAttribute('aria-pressed',n===i))
 }
 const auto=skyMode==='auto';
 autoSky.setAttribute('aria-pressed',auto);
 autoSky.title=(auto?'正在跟随当地时间，点击固定当前背景':'点击恢复自动切换')+' · 06:00 晴空 / 17:00 晚霞 / 19:00 星夜'
}
function syncSky(animate=true){
 clearTimeout(skyTimer);
 const now=new Date(),auto=skyMode==='auto';
 applySky(auto?localSky(now):Number(skyMode),animate);
 // Realign to the next minute, including after time zone changes or sleep.
 if(auto&&!document.hidden)skyTimer=setTimeout(syncSky,60000-now.getSeconds()*1000-now.getMilliseconds()+15)
}
function chooseSky(mode){
 skyMode=mode;
 try{localStorage.setItem(skyKey,mode)}catch{}
 syncSky();
 toast(mode==='auto'?'已跟随当地时间 · '+skyNames[palette]:'已固定为'+skyNames[palette])
}
function readSkyMode(value){
 return ['0','1','2'].includes(value)?value:'auto'
}
function initSky(){
 try{skyMode=readSkyMode(localStorage.getItem(skyKey))}catch{}
 autoSky.onclick=()=>chooseSky(skyMode==='auto'?String(palette):'auto');
 swatches.forEach((el,i)=>el.onclick=()=>chooseSky(String(i)));
 syncSky(false);
 const resume=()=>syncSky();
 document.addEventListener('visibilitychange',resume);
 window.addEventListener('focus',resume);
 window.addEventListener('pageshow',resume);
 window.addEventListener('storage',e=>{
  if(e.key===skyKey||e.key===null){skyMode=readSkyMode(e.newValue);syncSky()}
 })
}
const rnd=seeded(991);
for(let i=0;i<108;i++){
 const el=document.createElement('i');
 el.style.cssText='left:'+rnd()*99+'%;top:'+rnd()*83+'%;--speed:'+(3+rnd()*6)+'s;animation-delay:-'+rnd()*9+'s;--size:'+(rnd()*2+1.6)+'px';
 if(i%7===2)el.className='cross';
 stars.append(el)
}
new ResizeObserver(paint).observe(land);

 const glyphs={N:['11000011','11100011','11110011','11110011','11011011','11001111','11001111','11000111','11000011'],
 a:['0000000','0000000','0111110','0000011','0111111','1100011','1100011','1100011','0111111'],
 n:['0000000','0000000','1101110','1110011','1100011','1100011','1100011','1100011','1100011'],
 o:['0000000','0000000','0111110','1100011','1100011','1100011','1100011','1100011','0111110']};

// Drawn on the same pixel grid as the Latin mark.
glyphs['七']=[
'00000110000000000',
'00000110000000000',
'00000110000000000',
'00000110000001110',
'00000110011111110',
'00000111111110000',
'00111111110000000',
'11111110000000000',
'11000110000000000',
'00000110000000000',
'00000110000000000',
'00000110000000000',
'00000110000000110',
'00000110000000110',
'00000111000001110',
'00000011111111100',
'00000001111111000'];
glyphs['柒']=[
'00110000110000000',
'00011000110000110',
'00000000111111110',
'11000111111111000',
'01100111110000000',
'00011000110000110',
'00111000110000110',
'01110000111111110',
'01100001100000000',
'00000001100000000',
'11111111111111111',
'11111111111111111',
'00000111111000000',
'00011101101110000',
'00111001100111100',
'11100001100001111',
'10000001100000011'];
glyphs['乃']=[
'00111111111111000',
'00111111111111000',
'00001100000110000',
'00001100000110000',
'00001100001100000',
'00001100001100000',
'00001100011111111',
'00001100011111111',
'00001100000000011',
'00001100000000011',
'00011100000000011',
'00011000000000011',
'00111000000000011',
'00110000000000110',
'01100000000000110',
'11000000001111110',
'10000000000111100'];
const names=['NanaNo','七七','柒乃'];
function lettering(name){
 const chinese=name!=='NanaNo',cells=[];
 let x=0;
 for(const char of name){
  glyphs[char].forEach((row,y)=>[...row].forEach((c,i)=>{if(c==='1')cells.push([x+i,y])}));
  x+=glyphs[char][0].length+(chinese?4:1)
 }
 return {cells,w:chinese?x-3:x,h:chinese?19.6:10.6}
}
const marks=names.map(lettering);
function nameArt(n){
 const {cells,w,h}=marks[n];
 const d=cells.map(([x,y])=>'M'+x+' '+y+'h1v1h-1Z').join('');
 return '<svg aria-hidden="true" shape-rendering="crispEdges" viewBox="0 0 '+w+' '+h+'"><defs><path id="letters'+n+'" d="'+d+'"/></defs><use href="#letters'+n+'" x=".65" y="'+(n?2:1.45)+'" fill="#1a193d"/><use href="#letters'+n+'" y="'+(n?1:.8)+'" fill="#cd839b"/><use href="#letters'+n+'" fill="#fff2d9"/></svg>'
}
let nameTimer,nameIndex=0;
function nameplate(i,animate=false){
 nameIndex=i;
 const box=document.getElementById('word');
 if(!box.children.length)box.innerHTML=names.map((n,j)=>'<span class="alias" data-index="'+j+'">'+nameArt(j)+'</span>').join('');
 const old=box.querySelector('.current'),next=box.children[i];
 if(old===next)return;
 old?.classList.remove('current');
 next.classList.add('current');
 box.setAttribute('aria-label',names[i]);
 if(animate&&old&&!reduced.matches){
  old.animate([{opacity:1,transform:'translateY(0)'},{opacity:0,transform:'translateY(-12%)'}],{duration:230,easing:'ease-out'});
  next.animate([{opacity:0,clipPath:'inset(0 100% 0 0)',transform:'translateY(12%)'},{opacity:1,clipPath:'inset(0 0% 0 0)',transform:'translateY(0)'}],{delay:130,duration:425,fill:'backwards',easing:'steps(15,end)'})
 }
}
function cycleNames(){
 clearTimeout(nameTimer);
 if(document.body.classList.contains('resting')||reduced.matches||document.hidden||document.body.classList.contains('loading')||document.getElementById('homePage').hidden)return;
 nameTimer=setTimeout(()=>{nameplate((nameIndex+1)%3,true);cycleNames()},3900)
}
document.addEventListener('visibilitychange',cycleNames);


'use strict';
const $=q=>document.querySelector(q),all=q=>[...document.querySelectorAll(q)];
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const labels={bio:'关于',site:'关于本站',daily:'碎碎念',photos:'相册',ask:'信箱'};
const AVATARS={
 calm:'./avatar/nanano-calm.webp',
 smile:'./avatar/nanano-smile.webp',
 surprise:'./avatar/nanano-surprise.webp'
};
const AVATAR_KEYS=['calm','smile','surprise'];
let avatarsWarmed=false;
function warmAvatarsOnce(){
 if(avatarsWarmed)return;
 avatarsWarmed=true;
 Object.values(AVATARS).forEach(src=>{const i=new Image();i.src=src})
}
function setPortraitExpr(el,key,bounce=true){
 if(!el)return;
 const k=AVATARS[key]?key:'calm';
 const img=el.tagName==='IMG'?el:el.querySelector('img');
 if(img&&img.getAttribute('src')!==AVATARS[k])img.src=AVATARS[k];
 el.dataset.expr=k;
 if(bounce&&!reduced.matches){
  el.classList.remove('is-pop');void el.offsetWidth;el.classList.add('is-pop')
 }
}
const clone=o=>JSON.parse(JSON.stringify(o));
let data=clone(DEFAULT_BOOT.content), speech, typeTimer, resetTalk, toastTimer;
function toast(s){
 const t=$('#toast');t.textContent=s;t.classList.add('on');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('on'),3200)
}
function type(s,animate=true){
 speech=s;clearInterval(typeTimer);
 const p=$('#talk');p.dataset.rest='';p.textContent=s;
 if(!animate||reduced.matches)return;
 let i=0, chars=Array.from(s);
 p.textContent='';p.dataset.rest=s;
 typeTimer=setInterval(()=>{p.textContent+=chars[i++];p.dataset.rest=chars.slice(i).join('');if(i>=chars.length)clearInterval(typeTimer)},Math.max(15,Math.min(40,1150/chars.length)))
}
let dialogueVersion=0;
function answerButtons(list){
 const box=$('.answers');box.replaceChildren();
 for(const [label,action] of list){
  const b=document.createElement('button');b.textContent=label;b.onclick=action;if(list.length===4&&box.children.length===3)b.id='sit';box.append(b)
 }
}
async function exchange(text,options,animate=true){
 const version=++dialogueVersion, box=$('.answers'),p=$('#talk');
 const canMove=animate&&!reduced.matches&&!$('#homePage').hidden&&!document.hidden;
 const keyboard=box.contains(document.activeElement)&&document.activeElement.matches(':focus-visible');
 clearInterval(typeTimer);
 for(const el of [p,box,$('.bubble'),...box.children])for(const a of el.getAnimations())a.cancel();
 if(!canMove){box.inert=false;type(text,false);answerButtons(options);if(keyboard)box.firstChild.focus({preventScroll:true});return}
 const frames=[$('.bubble'),box],heights=frames.map(el=>el.offsetHeight);
 box.inert=true;
 const out=[p,...box.children].map(el=>el.animate([{opacity:1},{opacity:0,transform:'translateY(-4px)'}],{duration:140,easing:'ease-in',fill:'forwards'}));
 await Promise.allSettled(out.map(a=>a.finished));
 if(version!==dialogueVersion)return;
 out.forEach(a=>a.cancel());
 type(text);answerButtons(options);
 const targets=frames.map(el=>el.offsetHeight);
 const easing='cubic-bezier(.2,.7,.25,1)';
 frames.forEach((el,i)=>{
  if(heights[i]!==targets[i])el.animate([{height:heights[i]+'px'},{height:targets[i]+'px'}],{duration:300,easing})
 });
 p.animate([{opacity:0,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:240,easing});
 [...box.children].forEach((el,i)=>el.animate([{opacity:0,transform:'translateX(8px)'},{opacity:1,transform:'none'}],{duration:260,delay:80+i*48,easing,fill:'backwards'}));
 box.inert=false;
 if(keyboard&&!$('#homePage').hidden)box.firstChild.focus({preventScroll:true})
}
function greet(animate=false){
 resetTalk=true;
 const topics=data.choices.map(c=>[c.label,()=>reply(c)]);
 topics.push([data.restLabel||'我想在这里坐一会儿。',()=>openCove()]);
 exchange(welcome(),topics,animate);
 $('#advance').title='随机选一个话题';
 $('#advance').setAttribute('aria-label','随机选一个话题')
}
function reply(c){
 resetTalk=false;
 let items=[];
 if(c.target&&labels[c.target])items.push(['打开'+labels[c.target],()=>openPanel(c.target)]);
 items.push(['聊点别的',()=>greet(true)],['再说一遍',()=>type(c.reply)]);
 exchange(c.reply,items);
 $('#advance').title='显示全文或返回话题';$('#advance').setAttribute('aria-label',$('#advance').title)
}
function update(){
 refreshTrack();
 updateMagnet();$('#tagline').textContent=data.tagline;greet()
}
$('#advance').onclick=()=>{
 if($('.answers').inert)return;
 if($('#talk').textContent!==speech)type(speech,false);
 else if(resetTalk)reply(data.choices[Math.floor(Math.random()*data.choices.length)]);
 else greet()
};
$('#whale').onclick=()=>{
 reply({reply:whaleHello(),target:'photos'});
 if(!reduced.matches)$('#whale').animate([{transform:'translateY(0)'},{transform:'translateY(-16px) rotate(-5deg)'},{transform:'translateY(0)'}],{duration:500,easing:'ease-out'})
};


// The editor tools use the same document flow as the reading pages.
const page=$('#page'),home=$('#homePage');
let stack=[],content;
let previewAudio=null;
function stopPreviewAudio(){
 if(previewAudio){
  try{previewAudio.pause();previewAudio.removeAttribute('src');previewAudio.load()}catch{}
  previewAudio=null
 }
}
let activeFormDirty=()=>false;
function canLeaveForm(){
 if(!$('form'))return true;
 if(!activeFormDirty())return true;
 return confirm('当前编辑尚未保存，确定放弃修改离开吗？')
}
function show(title,html){
 stopPreviewAudio();
 activeFormDirty=()=>false;
 page.innerHTML='<section class="toolbox"><div class="toolhead"><button class="btn alt" id="back">返回</button><h2></h2></div><div class="frame" id="content"></div></section>';
 $('#back').onclick=()=>{if(canLeaveForm())back()};
 $('.toolhead h2').textContent=title;
 content=$('#content');content.innerHTML=html;
 window.scrollTo(0,0);enterPage(page)
}
function openPanel(key){go(key)}
function down(parent,child){
 const top=scrollY;
 stack.push(()=>{parent();window.scrollTo(0,top)});
 child()
}
function back(){
 stopPreviewAudio();
 activeFormDirty=()=>false;
 if(stack.length)stack.pop()();else go('home')
}
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!page.hidden&&$('#intro').hidden){
  if($('#captionForm')){$('#captionForm .minor').click();return}
  if(!canLeaveForm())return;
  if(stack.length)back();
  else if(current.section==='site')go('bio');
  else go(current.detail?current.section:'home')
 }
});
all('[data-open]').forEach(b=>b.onclick=()=>openPanel(b.dataset.open));
function actions(pairs,where=content){
 const el=document.createElement('div');el.className='actions';
 for(const [name,fn,cls='btn'] of pairs){
  const b=document.createElement('button');b.type='button';b.className=cls;b.textContent=name;b.onclick=fn;el.append(b)
 }
 where.append(el)
}
const stamp=entry=>entry.date?'<time>'+esc(entry.date)+'</time>':'';
function empty(text){return '<p class="hint">'+text+'</p>'}
const panels={};
const cards=[];
function photoSrc(p){
 if(p.url)return esc(p.url);
 const k=p.sky;
 if(!cards[k]){
  const c=document.createElement('canvas');c.width=340;c.height=255;
  const g=c.getContext('2d');skyline(g,c.width,c.height,k);
  const rand=seeded(22);
  g.fillStyle='#ffeac8';
  for(let i=0;i<85;i++){const x=rand()*335,y=rand()*190;g.fillRect(x,y,1,1);if(i%9===0){g.fillRect(x-2,y,5,1);g.fillRect(x,y-2,1,5)}}
  const whale=k===0?$('.pwhale').outerHTML.replace('<svg ','<svg x="72" y="37" width="196" height="145" '):'';
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="1020" height="765" viewBox="0 0 340 255"><image width="340" height="255" style="image-rendering:pixelated" href="'+c.toDataURL()+'"/>'+whale+'</svg>';
  cards[k]='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)
 }
 return cards[k]
}
function local(k,fallback){try{return JSON.parse(localStorage.getItem('pixel-'+k))??fallback}catch{return fallback}}
function keep(k,v){try{localStorage.setItem('pixel-'+k,JSON.stringify(v));return true}catch{alert('当前浏览器无法保存，请检查空间与权限。');return false}}
function fields(title,defs,submit,label='保存',hint='',opts={}){
 const html=defs.map(d=>{
  if(typeof d==='string')return d;
  const [name,value,max,rows,optional]=d, attrs=(optional?'':'required')+(max?' maxlength="'+max+'"':'');
  const countSpan=(max&&!Array.isArray(rows))?'<span class="field-count" data-max="'+max+'">'+String(value||'').length+' / '+max+'</span>':'';
  let tag=Array.isArray(rows)?'<select>'+rows.map(([key,text])=>'<option value="'+key+'" '+(key===value?'selected':'')+'>'+text+'</option>').join('')+'</select>':
   rows?'<textarea rows="'+rows+'" '+attrs+'>'+esc(value)+'</textarea>':'<input value="'+esc(value)+'" '+attrs+'>';
  return '<label><span class="field-head"><span>'+name+'</span>'+countSpan+'</span>'+tag+'</label>'
 }).join('');
 const draftBanner=opts.draftKey?'<div class="draft-bar" id="draftBar" hidden><span>发现上次未保存的草稿</span><div><button type="button" class="minor" id="restoreDraftBtn">恢复草稿</button><button type="button" class="minor" id="dropDraftBtn">丢弃</button></div></div>':'';
 show(title,draftBanner+'<form>'+html+(hint?'<small>'+hint+'</small>':'')+'<div class="upload-progress" id="formProgress" hidden><div class="up-track"><div class="up-fill" id="formProgressFill"></div></div><span class="up-text" id="formProgressText"></span></div><div class="actions"><button class="btn">'+label+'</button><button type="button" class="minor">取消</button></div><p class="hint" role="alert"></p></form>');
 const f=$('form');
 const controls=[...f.querySelectorAll('input:not([type=file]),textarea,select')];
 const initialSnap=()=>JSON.stringify(controls.map(el=>el.value));
 let baseline=initialSnap();
 let dirty=false;
 const updateCount=el=>{
  const c=el.closest('label')?.querySelector('.field-count');
  if(!c)return;
  const max=Number(c.dataset.max)||0,len=el.value.length;
  c.textContent=len+' / '+max;
  c.classList.toggle('is-near',max>0&&len>=max*0.9)
 };
 let draftTimer=null;
 const saveDraft=()=>{
  if(!opts.draftKey)return;
  clearTimeout(draftTimer);
  draftTimer=setTimeout(()=>{
   try{localStorage.setItem('pixel-draft-'+opts.draftKey,JSON.stringify({at:Date.now(),vals:controls.map(el=>el.value)}))}catch{}
  },360)
 };
 const clearDraft=()=>{
  clearTimeout(draftTimer);
  if(opts.draftKey)try{localStorage.removeItem('pixel-draft-'+opts.draftKey)}catch{}
 };
 controls.forEach(el=>{
  updateCount(el);
  el.addEventListener('input',()=>{dirty=initialSnap()!==baseline;updateCount(el);if(dirty)saveDraft()});
  el.addEventListener('change',()=>{dirty=initialSnap()!==baseline;updateCount(el);if(dirty)saveDraft()})
 });
 f.querySelectorAll('input[type=file]').forEach(el=>{
  el.addEventListener('change',()=>{if(el.files&&el.files.length)dirty=true})
 });
 if(opts.draftKey){
  try{
   const raw=JSON.parse(localStorage.getItem('pixel-draft-'+opts.draftKey)||'null');
   if(raw&&Array.isArray(raw.vals)&&raw.vals.length===controls.length&&JSON.stringify(raw.vals)!==baseline){
    const bar=$('#draftBar');
    if(bar){
     bar.hidden=false;
     $('#restoreDraftBtn').onclick=()=>{
      raw.vals.forEach((v,idx)=>{if(controls[idx]){controls[idx].value=v;updateCount(controls[idx])}});
      dirty=true;bar.hidden=true;toast('已恢复上次未保存的草稿')
     };
     $('#dropDraftBtn').onclick=()=>{clearDraft();bar.hidden=true}
    }
   }
  }catch{}
 }
 activeFormDirty=()=>dirty;
 f.querySelector('.minor').onclick=()=>{if(canLeaveForm())back()};
 f.onsubmit=async e=>{
  e.preventDefault();
  const vals=controls.map(el=>el.value.trim());
  const btn=f.querySelector('.btn');
  const origLabel=btn.textContent;
  const alertEl=f.querySelector('[role=alert]');
  if(alertEl)alertEl.textContent='';
  btn.disabled=true;
  const setStatus=(txt,pct)=>{
   const box=$('#formProgress'),fill=$('#formProgressFill'),tEl=$('#formProgressText');
   if(!box)return;
   if(!txt){box.hidden=true;return}
   box.hidden=false;
   if(tEl)tEl.textContent=txt;
   if(fill)fill.style.width=(typeof pct==='number'?Math.max(4,Math.min(100,pct)):100)+'%';
   box.classList.toggle('is-indeterminate',typeof pct!=='number')
  };
  try{
   if(controls.some((el,i)=>el.required&&!vals[i]))throw Error('请填好内容。');
   await submit(vals,{setStatus,btn});
   dirty=false;clearDraft()
  }catch(err){
   setStatus('');
   if(alertEl)alertEl.textContent=err.message||'保存失败，请重试。'
  }finally{
   if(btn.isConnected){btn.disabled=false;btn.textContent=origLabel}
  }
 }
}

// A single loop. Use the built-in melody unless the author supplied an audio file.
const musicButton=$('#music'),quietMusic=$('#quietMusic'),level=$('#level input');
quietMusic.append(musicButton.querySelector('svg').cloneNode(true));
let audio=null,master,beatClock,trackFile,trackKey,desiredSound=local('music',null),audioLoading=false,playSeq=0;
function remember(key,value){
 try{localStorage.setItem('pixel-'+key,JSON.stringify(value))}catch{}
}
level.value=local('volume',65);
function adjustVolume(){
 const v=Number(level.value)/100;
 if(master&&audio)try{master.gain.setTargetAtTime(v/.65,audio.currentTime,.05)}catch{}
 if(trackFile)trackFile.volume=v
}
function soundControls(){
 const active=!!audio||!!trackFile||audioLoading;
 for(const button of [musicButton,quietMusic]){
  button.setAttribute('aria-pressed',active);
  button.classList.toggle('is-loading',audioLoading);
  button.title=audioLoading?'音乐缓冲中…（点击取消）':(active?'暂停音乐':'播放音乐');
  button.setAttribute('aria-label',button.title);
  const sp=button.querySelector('span');
  if(sp&&button===musicButton)sp.textContent=audioLoading?'缓冲中…':'音乐'
 }
}
function stopLoop(){
 playSeq++;
 audioLoading=false;
 clearInterval(beatClock);
 if(audio)audio.close().catch(()=>{});
 if(trackFile){try{trackFile.pause();trackFile.removeAttribute('src');trackFile.load()}catch{}}
 audio=master=trackFile=null;
 soundControls()
}
function melody(ctx){
 let step=0;
 function tone(n,volume,wave){
  const t=ctx.currentTime,o=ctx.createOscillator(),v=ctx.createGain();
  o.type=wave;o.frequency.value=440*2**((n-69)/12);
  v.gain.setValueAtTime(.00001,t);v.gain.exponentialRampToValueAtTime(volume,t+.04);
  v.gain.exponentialRampToValueAtTime(.00001,t+1.8);
  o.connect(v).connect(master);o.start(t);o.stop(t+2)
 }
 function beat(){
  if(ctx.state!=='running')return;
  const seq=[74,76,81,0,78,0,76,69,71,74,78,0,81,78,0,74,67,71,74,78,0,76,74,0,69,73,76,0,71,69,0,0];
  if(seq[step])tone(seq[step],.025,'triangle');
  if(step%4===0)tone([50,54,47,50,43,47,45,52][step/4],.026,'sine');
  step=(step+1)%seq.length
 }
 beat();beatClock=setInterval(beat,340)
}
async function startBuiltinMelody(seq){
 const ctx=audio=new AudioContext();
 master=ctx.createGain();master.connect(ctx.destination);adjustVolume();
 await ctx.resume();
 if(seq!==playSeq||audio!==ctx){ctx.close().catch(()=>{});return}
 melody(ctx)
}
async function startLoop(){
 if(audio||trackFile||audioLoading)return;
 stopPreviewAudio();
 const seq=++playSeq;
 audioLoading=true;
 soundControls();
 try{
  trackKey=data.track?.url||'';
  if(trackKey){
   const el=new Audio();
   el.preload='auto';
   el.loop=true;
   el.src=trackKey;
   trackFile=el;
   adjustVolume();
   await el.play();
   if(seq!==playSeq){try{el.pause()}catch{}return}
  }else{
   await startBuiltinMelody(seq)
  }
 }catch(err){
  if(seq!==playSeq)return;
  // 若是自定义音频解码/加载出错，自动降级为内置像素旋律并明确提示
  const hadCustom=!!trackKey;
  if(trackFile){try{trackFile.pause()}catch{}trackFile=null}
  if(hadCustom&&err&&err.name!=='NotAllowedError'){
   try{
    await startBuiltinMelody(seq);
    toast('自定义音频加载失败（可能是格式不兼容或链接失效），已暂切回像素旋律。')
   }catch{
    stopLoop();toast('音乐暂时没能播放，点音符可以再试一次。')
   }
  }else{
   stopLoop();toast('音乐暂时没能播放，点音符可以再试一次。')
  }
 }finally{
  if(seq===playSeq){audioLoading=false;soundControls()}
 }
}
function toggleMusic(){
 const running=!!(audio||trackFile||audioLoading);
 desiredSound=!running;remember('music',desiredSound);
 if(desiredSound)startLoop();else stopLoop()
}
quietMusic.onclick=musicButton.onclick=toggleMusic;
level.oninput=()=>{remember('volume',Number(level.value));adjustVolume()};
function restoreMusic(e){
 if(!e.isTrusted||e.type==='keydown'&&!['Enter',' '].includes(e.key))return;
 document.removeEventListener('click',restoreMusic,true);
 document.removeEventListener('keydown',restoreMusic,true);
 if(desiredSound&&!e.target.closest('#music,#quietMusic,#level'))startLoop()
}
document.addEventListener('click',restoreMusic,true);
document.addEventListener('keydown',restoreMusic,true);
document.addEventListener('visibilitychange',()=>{
 if(audio)document.hidden?audio.suspend():audio.resume();
 if(trackFile)document.hidden?trackFile.pause():trackFile.play().catch(stopLoop)
});
function refreshTrack(){
 if((audio||trackFile||audioLoading)&&trackKey!==(data.track?.url||'')){stopLoop();startLoop()}
}

// Small sprites share the same low-resolution grid as the harbour.
const weatherLayer=$('#weather'),sea=weatherLayer.getContext('2d');
let nextMeteor=6+Math.random()*10,meteorFlight;
let elapsed=0,worldTick,lastWorld=performance.now(),lastPalette=-1,sunsetStart=0;
const passing=Math.random()*80,catTime=28+Math.random()*146;
const cloudPalettes=[
 ['#ffbbaf','#be8ebe','#6e639f','#504b8a'],
 ['#ffe3a8','#ffad87','#df7978','#b85e70'],
 ['#fff9df','#d9edf1','#abd8e9','#84c8e0']
];
function drawWorld(){
 const w=land.width,h=land.height;
 if(!w||!h||!skylineDetails)return;
 if(weatherLayer.width!==w||weatherLayer.height!==h){weatherLayer.width=w;weatherLayer.height=h}
 sea.clearRect(0,0,w,h);
 const t=reduced.matches?0:elapsed,day=palette===2,night=palette===0;
 if(lastPalette!==palette){sunsetStart=t;lastPalette=palette}
 if(!reduced.matches&&night&&t>nextMeteor){
  const meteor=$('#meteor');
  meteor.style.left=(38+Math.random()*56)+'%';
  meteor.style.top=(4+Math.random()*27)+'%';
  const shift=Math.round(Math.min(h,w)*(.17+Math.random()*.2)*innerHeight/h);
  meteorFlight=meteor.animate([{opacity:0,transform:'none'},{opacity:.96,offset:.24},{opacity:0,transform:'translate(-'+shift+'px,'+shift+'px)'}],{duration:1250+Math.random()*975,easing:'ease-in-out'});
  nextMeteor=t+22+Math.random()*54
 }else if(!night||reduced.matches)meteorFlight?.cancel();
 const col=paints[palette],clouds=cloudPalettes[palette];
 const far=Math.round(.929*h);
 function rect(color,x,y,a=1,b=1){
  sea.fillStyle=color;sea.fillRect(Math.floor(x),Math.floor(y),Math.ceil(a),Math.ceil(b))
 }
 // Each bank of clouds has a fine light rim and a few detached wisps.
 function cloud(x,y,len,tall,seed,alpha){
  const rand=seeded(seed),peaks=[];
  for(let j=0;j<9;j++){
   const u=(j+.3+rand()*.45)/9;
   peaks.push([u,len*(.064+rand()*.125),tall*(.34+rand()*.72)*Math.sin(u*Math.PI)])
  }
  sea.globalAlpha=alpha;
  for(let i=0;i<len;i+=2){
   let v=0;
   for(const [u,r,z] of peaks){
    const f=(i-u*len)/r;
    if(f*f<1)v=Math.max(v,Math.sqrt(1-f*f)*z)
   }
   const k=Math.round(v);
   if(k<1)continue;
   rect(clouds[0],x+i,y-k,2,k);
   if(k>1)rect(clouds[1],x+i,y-k+1,2,k-1);
   if(k>3)rect(clouds[2],x+i,y-k+Math.ceil(k*.44),2,Math.floor(k*.56));
   if(k>6)rect(clouds[3],x+i,y-Math.floor(k*.25),2,Math.floor(k*.25))
  }
  for(let j=0;j<5;j++)rect(clouds[j%3],x+rand()*len*.95,y+1+rand()*3,len*(.03+rand()*.16));
  sea.globalAlpha=1
 }
 for(const [i,[u,v,l,s]] of [[-.12,.32,.32,.74],[.64,.22,.19,.44],[.82,.58,.36,.83],[.23,.70,.2,.53],[-.08,.61,.25,.61],[.46,.46,.13,.31]].entries()){
  const x=((u+l)*w+t*s)%(w*(1+l))-l*w;
  const clear=innerWidth<741&&v>.3&&v<.56;
  cloud(x,h*v,w*l,Math.min(h*.125,w*l*.24),235+i,clear?.09:night?.19:.51)
 }
 // Gliding seabirds, staggered wing beats.
 const flight=((t+passing)%61)/22;
 if(!night&&flight<1){
  for(const [i,[dx,dy]] of [[0,0],[-13,-5],[-22,2],[-36,-1]].entries()){
   const x=(w+60)*flight+dx-6,y=h*(.17+.22*flight+.031*Math.sin(6*flight))+dy;
   const wing=Math.round(1.35*Math.sin(5*t+i));
   rect(col[8],x,y,2);
   for(const side of [-1,1]){
    rect(col[8],x+(side===1?2:-2),y-wing,2);
    rect(col[8],x+(side===1?4:-3),y-wing-Math.sign(wing))
   }
  }
 }
 // A beacon on the breakwater.
 const lx=Math.round(.24*w),ly=far-2;
 const beacon=night?'#ffebb0':'#ffe3ab',tower=day?'#ffefce':'#ffe1b8';
 rect(col[8],lx-10,ly,22,2);rect(col[8],lx-5,ly-2,12,2);
 rect(col[9],lx-3,ly-14,7,13);rect(tower,lx-2,ly-12,4,10);
 rect('#ca6772',lx-2,ly-9,4,3);rect(col[9],lx-4,ly-14,9,2);
 rect(col[9],lx-2,ly-18,5,4);rect(col[9],lx-1,ly-19,3);rect(col[9],lx,ly-21,1,2);
 rect(beacon,lx-1,ly-17,3,3);
 if(!day){
  const intensity=Math.pow((1+Math.cos(t*1.25))*.5,7);
  sea.globalAlpha=.08+intensity*.19;
  rect(beacon,lx-4,ly-19,9,7);
  sea.globalAlpha=.05+intensity*.11;
  for(let i=0;i<42;i+=2)rect(beacon,lx+4+i,ly-16-Math.floor(i/7),2,1+2*Math.floor(i/7));
  sea.globalAlpha=1
 }
 // Ripples catch the light of a passing ferry.
 const water=h-far,boat=((t+passing*.46)%92)/92;
 const bx=Math.round(w*(.24+.56*boat)),by=far+Math.floor(water*.48+Math.sin(t*1.52)*.65);
 const random=seeded(63);
 for(let i=0;i<54;i++){
  const px=random(),py=random();
  const shine=(Math.sin(2*t+i)+1)*.24;
  sea.globalAlpha=.13+shine;
  rect(i%3?col[6]:beacon,w*(.25+px*.54)+Math.sin(t*.76+i)*3,far+py*water,random()*4+1)
 }
 sea.globalAlpha=Math.min(1,boat*14,(1-boat)*14);
 if(w>120){
  rect(col[9],bx-7,by-1,14,2);rect(col[9],bx-5,by+1,10);
  rect(col[9],bx-4,by-4,8,3);rect(col[9],bx-2,by-7,1,3);
  rect('#ff9a88',bx-4,by-7,2);rect(beacon,bx-3,by-3,2);rect(beacon,bx,by-3,2);
  rect(col[5],bx-10,by+2,7);
  sea.globalAlpha*=.55;rect(beacon,bx-3,by+3,4)
 }
 sea.globalAlpha=1;
 if(!day){
  const lights=skylineDetails.windows;
  for(const [i,[x,y]] of lights.entries()){
   const wait=(i*17%31)*.45;
   const delay=night||reduced.matches?1:Math.min(1,Math.max(0,t-sunsetStart-wait));
   if(delay<1)rect(col[8],x,y,2,2);
   sea.globalAlpha=delay*(.75+.24*Math.cos(t*.52+i*61));
   rect(i%3===0?'#fff3b1':col[10],x,y,2,2)
  }
  sea.globalAlpha=1
 }
 const cat=(t+174-catTime)%174,roof=skylineDetails.roof;
 if(!reduced.matches&&roof&&cat<16){
  const x=roof.x+Math.floor(roof.width*(roof.flat?.75:.5)),y=roof.top-(roof.flat?0:Math.floor(roof.width*.43));
  const ink='#14142e';
  sea.globalAlpha=Math.max(0,Math.min(1,cat,16-cat));
  rect('#f4aa85',x-1,y-10,1);rect('#f4aa85',x+4,y-10,1);
  rect(ink,x-3,y-5,5,6);rect(ink,x-2,y-8,6,5);
  rect(ink,x-2,y-10,1,2);rect(ink,x+3,y-10,1,2);
  rect(ink,x-1,y-9);rect(ink,x+2,y-9);
  rect('#ee917e',x-2,y-3,4);
  if(cat%4>.24){rect('#ffda8b',x-1,y-6);rect('#ffda8b',x+2,y-6)}
  for(let i=0;i<6;i++)rect(ink,x-4-i,y-1-i*.4+Math.sin(t*2)*i*.29,1,2);
  sea.globalAlpha=1
 }
}
function worldClock(){
 clearTimeout(worldTick);
 const now=performance.now();
 const introBusy=document.body.classList.contains('loading');
 if(!reduced.matches&&!document.hidden&&!introBusy)elapsed+=Math.min(.4,(now-lastWorld)/1000);
 lastWorld=now;
 if(!document.hidden&&!introBusy)drawWorld();
 if(!reduced.matches&&!document.hidden&&!introBusy)worldTick=setTimeout(worldClock,140)
}
document.addEventListener('visibilitychange',worldClock);
reduced.addEventListener('change',worldClock);
worldClock();

// Personal touches are local to this browser. No visitor identifiers leave the page.
const arrived=Date.now(),previousVisit=Number(local('lastVisit',0));
let returning=previousVisit>0&&arrived-previousVisit>20*3600000;
try{
 const prior=sessionStorage.getItem('nana-welcome');
 if(prior)returning=false;
 else sessionStorage.setItem('nana-welcome','seen')
}catch{}
remember('lastVisit',arrived);
let firstWhale=true;
function welcome(){
 if(data.warm===false)return data.greeting;
 const today=new Date(),h=today.getHours();
 if(data.special&&data.specialDate===today.toLocaleDateString('sv-SE').slice(5))return data.special;
 if(returning)return '好久不见呀。窗边的位置还给你留着呢。';
 if(!previousVisit)return data.greeting;
 if(h<5||h>=23)return '还醒着呀。想说说话，还是一起看看星星？';
 if(h<9)return '早呀，今天也慢慢来吧。想聊点什么？';
 if(h>=17&&h<19)return '刚好赶上晚霞。要一起看一会儿吗？';
 return data.greeting
}
function whaleHello(){
 const normal=firstWhale||data.warm===false;
 firstWhale=false;
 if(normal)return data.whale;
 return tileChoice([data.whale,'它绕着你的手指游了一圈，又悄悄靠近了一点。','噗噜。小鲸鱼把今天的第一串泡泡送给你。','它把尾巴翘起来，好像在跟你打招呼。'])
}

const cove=$('#cove'),swimmer=$('#swimmer'),house=$('.site');
swimmer.append($('#whale .pwhale').cloneNode(true));
let coveActive=false,entryTimer,swimFrame,drift,exitTween;
const randBetween=(a,b)=>a+(b-a)*Math.random();
function homePosition(){
 const r=$('#whale .pwhale').getBoundingClientRect();
 return {x:r.left+r.width/2,y:r.top+r.height/2,w:r.width}
}
function swimWidth(){
 return Math.min(innerWidth*.42,innerHeight*.34,320)
}
function placeWhale(){
 const {x,y,w,roll,facing,turn}=drift;
 swimmer.style.width=w+'px';
 swimmer.style.transform='translate('+x+'px,'+y+'px) translate(-50%,-50%) rotate('+roll+'deg) scaleX('+(facing*turn)+')'
}
function floatBits(x,y,kind='foam'){
 if(reduced.matches)return;
 const count=kind==='bubble'?4:kind==='love'?5:2;
 for(let i=0;i<count;i++){
  const el=document.createElement('i');
  el.setAttribute('aria-hidden','true');
  el.className='air '+kind;
  el.style.left=x+'px';el.style.top=y+'px';
  if(kind==='love')el.innerHTML=ico('heart');
  if(kind==='nap')el.textContent='z';
  cove.append(el);
  const side=randBetween(-.19,.19)*drift.w,dy=randBetween(.29,.68)*drift.w;
  const anim=el.animate([{opacity:0,transform:'scale(.3)'},{opacity:1,offset:.24},{opacity:0,transform:'translate('+side+'px,-'+dy+'px) scale('+randBetween(.85,1.4)+')'}],{duration:randBetween(1700,2800),delay:i*230,easing:'ease-out',fill:'both'});
  anim.onfinish=anim.oncancel=()=>el.remove()
 }
}
function steer(x,y,seconds){
 const d=drift,w=swimWidth(),margin=w*.57,top=w*.45;
 const left=Math.max(margin,Math.min(innerWidth-margin,x));
 const high=Math.max(top,Math.min(innerHeight*.8-top,y));
 const facing=Math.abs(left-d.x)<22?d.facing:left<d.x?1:-1;
 d.path={x:d.x,y:d.y,w:d.w,from:d.facing,to:facing,tx:left,ty:high,time:d.time,duration:seconds};
 d.napping=false;swimmer.classList.remove('napping','cuddle')
}
function swim(now){
 if(!drift||!coveActive||document.hidden||reduced.matches)return;
 const d=drift;
 swimFrame=requestAnimationFrame(swim);
 if(now-d.last<30)return;
 d.time+=Math.min(.08,(now-d.last)/1000);d.last=now;
 const p=d.path,t=d.time-p.time,f=Math.min(1,t/p.duration),v=ease(f),bend=Math.sin(f*Math.PI);
 let facing=p.to;
 d.turn=1;
 if(p.from!==p.to&&t<.82){
  const flip=Math.cos(t/.82*Math.PI);
  facing=flip>0?p.from:p.to;
  d.turn=.29+.71*Math.abs(flip)
 }
 d.facing=facing;
 d.w=p.w+(swimWidth()-p.w)*v;
 d.x=p.x+(p.tx-p.x)*v;
 d.y=p.y+(p.ty-p.y)*v+Math.sin(d.time*1.2)*d.w*.034-Math.min(d.w*.21,p.ty*.18,p.y*.18)*bend;
 d.roll=Math.sin(t*1.3)*2-facing*bend*Math.max(-10,Math.min(10,(p.ty-p.y)*.09));
 if(d.spin!==null){
  const phase=Math.min(1,(d.time-d.spin)/1.65);
  d.roll-=facing*360*ease(phase);
  if(phase===1)d.spin=null
 }
 placeWhale();
 if(d.time>d.breath){
  floatBits(d.x-d.w*.31*facing,d.y-.11*d.w,d.napping==='yes'?'nap':'bubble');
  d.breath=d.time+randBetween(4.2,7.6)
 }
 if(f===1&&d.napping===false){
  d.napping=Math.random()<.27?'yes':'no';
  d.rest=d.time+(d.napping==='yes'?6:randBetween(.8,2.6));
  if(d.napping==='yes'&&d.spin===null){swimmer.classList.add('napping');d.breath=d.time+.1}
 }
 if(f===1&&d.time>d.rest){
  const toRight=d.x<innerWidth*.5;
  steer(innerWidth*(toRight?randBetween(.59,.88):randBetween(.12,.41)),innerHeight*randBetween(.26,.7),randBetween(8.5,14))
 }
}
function restartSwim(){
 cancelAnimationFrame(swimFrame);
 if(!drift||!coveActive)return;
 if(reduced.matches){
  Object.assign(drift,{x:innerWidth*.5,y:innerHeight*.44,w:swimWidth(),roll:0,turn:1});
  placeWhale()
 }else if(!document.hidden){
  drift.last=performance.now();swimFrame=requestAnimationFrame(swim)
 }
}
function driftAway(){
 clearTimeout(entryTimer);
 if(!coveActive||drift)return;
 type(speech,false);
 drift={...homePosition(),time:0,last:performance.now(),roll:0,turn:1,facing:1,spin:null,breath:1.45};
 placeWhale();
 document.body.classList.add('resting');
 cove.classList.add('sailing');
 clearTimeout(nameTimer);
 steer(innerWidth*.42,innerHeight*.44,5.6);
 restartSwim()
}
function openCove(direct=false){
 if(coveActive)return;
 if(!direct)history.pushState({cove:true},'','#rest');
 coveActive=true;
 exitTween?.cancel();exitTween=null;document.body.classList.remove('gliding');
 cove.hidden=false;
 $('#toast').classList.remove('on');
 house.inert=true;
 cove.focus({preventScroll:true});
 document.body.classList.add('sitting');
 if(!direct&&desiredSound!==false)startLoop();
 if(direct){driftAway();return}
 const phrase=data.restReply||'好呀，我也想发会儿呆。\n我们一起看看天空吧。';
 $('#quietLine').textContent=phrase;
 type(phrase);
 if(!reduced.matches)$('#talk').animate([{opacity:.12},{opacity:1}],{duration:340});
 entryTimer=setTimeout(driftAway,Math.max(2360,Math.min(8500,phrase.length*105)))
}
function closeCove(immediate=false){
 coveActive=false;
 cancelAnimationFrame(swimFrame);clearTimeout(entryTimer);
 house.inert=false;
 document.body.classList.remove('sitting');
 cove.classList.remove('sailing');
 cove.querySelectorAll('.air').forEach(e=>e.remove());
 swimmer.classList.remove('napping');
 greet();cycleNames();
 $('#quietLine').textContent='';
 const end=()=>{
  document.body.classList.remove('gliding');
  cove.hidden=true;exitTween=null;
  cycleNames()
 };
 const wasFlying=drift;
 drift=null;
 if(wasFlying&&!immediate&&!reduced.matches){
  document.body.classList.add('gliding');
  const target=homePosition(),scale=target.w/wasFlying.w;
  const dest='translate('+target.x+'px,'+target.y+'px) translate(-50%,-50%) scale('+scale+')';
  const start=swimmer.style.transform;
  exitTween=swimmer.animate([{transform:start},{transform:dest}],{duration:980,easing:'cubic-bezier(.3,0,.22,1)',fill:'forwards'});
  const anim=exitTween;
  anim.onfinish=()=>{if(exitTween===anim){end();anim.cancel()}}
 }else end();
 document.body.classList.remove('resting');
 if(!immediate)$('#sit')?.focus({preventScroll:true})
}
function goBackInside(){
 if(!coveActive)return;
 if(history.state?.cove)history.back();
 else{history.replaceState(null,'','#home');closeCove()}
}
$('#returnHome').onclick=goBackInside;
cove.addEventListener('click',e=>{
 if(!coveActive||e.target.closest('#quietTools'))return;
 if(!drift){driftAway();return}
 if(e.target.closest('#swimmer')){
  if(reduced.matches){swimmer.classList.toggle('cuddle');return}
  floatBits(drift.x,drift.y-drift.w*.18,'love');
  swimmer.classList.remove('napping');
  drift.spin=drift.time;
  if(drift.napping==='yes'){drift.napping='no';drift.rest=drift.time+2}
  return
 }
 if(!reduced.matches){
  const seconds=Math.min(6,2+Math.hypot(drift.x-e.clientX,drift.y-e.clientY)/innerWidth*4);
  steer(e.clientX,e.clientY,seconds);floatBits(e.clientX,e.clientY)
 }
});
document.addEventListener('keydown',e=>{
 if(coveActive&&e.key==='Escape'){e.preventDefault();goBackInside()}
});
window.addEventListener('resize',()=>{
 if(!drift)return;
 steer(innerWidth*.48,innerHeight*.45,2);
 restartSwim()
});
document.addEventListener('visibilitychange',restartSwim);
reduced.addEventListener('change',restartSwim);

// Optional fields are absent from older backups.
const moods=['开心','平静','期待','困困','低落','想念'],weatherTypes=['晴','多云','雨','雪','风'];
const recentLabels=['在写','在做','在听'];
function validExtra(o,valid){
 const optional=(s,n)=>s===undefined||s===''||valid(s,n);
 const trackOk=u=>typeof u==='string'&&(/^\/api\/music\/file\/[^\s]+$/.test(u)||/^https:\/\/[^\s]+$/i.test(u)||/^data:audio\/(mpeg|mp4|ogg|wav|x-wav|webm|aac|flac);base64,[A-Za-z0-9+/]+={0,2}$/.test(u));
 return optional(o.restLabel,16)&&optional(o.restReply,60)&&optional(o.special,80)&&
  (o.warm===undefined||typeof o.warm==='boolean')&&(!o.specialDate||validMonthDay(o.specialDate))&&
  (!o.recent||Array.isArray(o.recent)&&o.recent.length===3&&o.recent.every(x=>optional(x,36)))&&
  (!o.track||valid(o.track.name,255)&&trackOk(o.track.url))
}
function validMonthDay(day){
 if(!/^\d\d-\d\d$/.test(day))return false;
 const d=new Date('2024-'+day+'T00:00:00Z');
 return !isNaN(d)&&d.toISOString().slice(5,10)===day
}
function uploadRoomAudio(file,onProgress){
 return new Promise((resolve,reject)=>{
  if(!file||!file.size||file.size>20*1024*1024)return reject(Error('请选 20 MB 以内的音频，推荐 MP3 / M4A / OGG。'));
  if(localPreviewMode){
   let p=18;
   if(onProgress)onProgress(p);
   const iv=setInterval(()=>{
    p=Math.min(100,p+28);
    if(onProgress)onProgress(p);
    if(p>=100){clearInterval(iv);resolve(URL.createObjectURL(file))}
   },110);
   return
  }
  const xhr=new XMLHttpRequest();
  xhr.open('POST','/api/music/upload?name='+encodeURIComponent(file.name||'room.mp3'));
  xhr.withCredentials=true;
  const extMime={mp3:'audio/mpeg',m4a:'audio/mp4',ogg:'audio/ogg',wav:'audio/wav',flac:'audio/flac',aac:'audio/aac',webm:'audio/webm'};
  const ext=(/\.(mp3|m4a|ogg|wav|flac|aac|webm)$/i.exec(file.name||'')||[])[1]?.toLowerCase()||'';
  const mime=(file.type&&/^audio\//i.test(file.type)&&!(file.type==='audio/mpeg'&&ext&&ext!=='mp3'))?file.type:(extMime[ext]||'audio/mpeg');
  xhr.setRequestHeader('Content-Type',mime);
  xhr.upload.onprogress=e=>{
   if(e.lengthComputable&&onProgress)onProgress(Math.round((e.loaded/e.total)*92))
  };
  xhr.onload=()=>{
   let d={};
   try{d=JSON.parse(xhr.responseText||'{}')}catch{}
   if(xhr.status>=200&&xhr.status<300&&d.src){
    if(onProgress)onProgress(100);
    resolve(d.src)
   }else{
    reject(Error(d.error||'音频上传失败（HTTP '+xhr.status+'），请确认已登录店长账号且 R2 已绑定。'))
   }
  };
  xhr.onerror=()=>reject(Error('上传网络中断，请检查网络后重试。'));
  xhr.ontimeout=()=>reject(Error('上传超时，建议换小一点的 MP3 / M4A 文件重试。'));
  xhr.timeout=90000;
  xhr.send(file)
 })
}
function songEditor(){
 let chosenMode=data.track?.url?'library':'original';
 let selectedLib=null;
 let localPreviewUrl='';
 const curUrl=data.track?.url||'';
 const curName=data.track?.name||'原来的像素旋律';

 show('房间里的音乐',`
  <div class="song-studio">
   <div class="song-now-card">
    <div>
     <small>当前房间单曲</small>
     <strong id="songNowName">${esc(curName)}</strong>
    </div>
    <button type="button" class="btn alt song-test-btn" id="songTestCur">${curUrl?'▶ 试听':'▶ 试听像素旋律'}</button>
   </div>

   <div class="song-tabs" role="tablist">
    <button type="button" class="song-tab is-on" data-smode="library">🎵 选主站八音盒曲库</button>
    <button type="button" class="song-tab" data-smode="upload">⬆ 上传新音频到 R2</button>
    <button type="button" class="song-tab" data-smode="original">🎹 恢复像素旋律</button>
   </div>

   <div class="song-pane" id="songPaneLibrary">
    <p class="hint" style="margin:0 0 10px">直接选用主站八音盒已上传的曲目，无需重复上传，秒换秒播。</p>
    <div class="song-lib-list" id="songLibList"><p class="hint">正在读取八音盒曲库…</p></div>
   </div>

   <div class="song-pane" id="songPaneUpload" hidden>
    <label style="margin-bottom:10px">选择音频文件（支持 MP3 / M4A / OGG / WAV / FLAC / AAC / WebM，上限 20 MB）
     <input type="file" id="songUploadInput" accept="audio/mpeg,audio/ogg,audio/mp4,audio/wav,audio/webm,audio/aac,audio/flac,.mp3,.m4a,.ogg,.wav,.flac,.aac,.webm">
    </label>
    <div class="song-picked-row" id="songPickedRow" hidden>
     <span id="songPickedInfo"></span>
     <button type="button" class="minor" id="songTestPicked">▶ 本地试听</button>
    </div>
    <div class="upload-progress" id="songUpProg" hidden>
     <div class="up-track"><div class="up-fill" id="songUpFill"></div></div>
     <span class="up-text" id="songUpText"></span>
    </div>
   </div>

   <div class="song-pane" id="songPaneOriginal" hidden>
    <p class="hint" style="margin:6px 0">将切回小屋自带的温柔 8-bit 像素钢琴旋律（不消耗任何网络流量）。</p>
   </div>

   <div class="actions" style="margin-top:18px">
    <button type="button" class="btn" id="songSaveBtn">保存并应用</button>
    <button type="button" class="minor" id="songCancelBtn">取消</button>
   </div>
   <p class="hint" id="songAlert" role="alert"></p>
  </div>
 `);

 let previewTarget='';
 const togglePreview=(url,btnEl,idleText)=>{
  const resetBtns=()=>{
   all('.song-test-btn,.song-lib-play,#songTestPicked').forEach(b=>{
    if(b.dataset.idle)b.textContent=b.dataset.idle
   })
  };
  if(previewAudio&&previewTarget===url){
   stopPreviewAudio();previewTarget='';resetBtns();return
  }
  stopPreviewAudio();
  stopLoop();
  resetBtns();
  if(!url){
   startLoop();toast('正在播放内置像素旋律');return
  }
  if(!btnEl.dataset.idle)btnEl.dataset.idle=idleText||btnEl.textContent;
  previewTarget=url;
  btnEl.textContent='⏹ 停止';
  const a=new Audio(url);
  a.volume=Number(level.value)/100;
  previewAudio=a;
  a.onended=()=>{if(previewAudio===a){stopPreviewAudio();previewTarget='';resetBtns()}};
  a.onerror=()=>{if(previewAudio===a){stopPreviewAudio();previewTarget='';resetBtns();toast('试听失败：该音频格式不受当前浏览器支持或文件不存在')}}
  a.play().catch(()=>{if(previewAudio===a){stopPreviewAudio();previewTarget='';resetBtns();toast('试听未能启动，请再点一次')}})
 };

 $('#songTestCur').onclick=e=>togglePreview(curUrl,e.currentTarget,curUrl?'▶ 试听':'▶ 试听像素旋律');

 const switchTab=(mode)=>{
  chosenMode=mode;
  all('.song-tab').forEach(t=>t.classList.toggle('is-on',t.dataset.smode===mode));
  $('#songPaneLibrary').hidden=mode!=='library';
  $('#songPaneUpload').hidden=mode!=='upload';
  $('#songPaneOriginal').hidden=mode!=='original';
  $('#songAlert').textContent=''
 };
 all('.song-tab').forEach(t=>t.onclick=()=>switchTab(t.dataset.smode));
 switchTab('library');

 // 加载主站八音盒曲库
 (async()=>{
  const box=$('#songLibList');
  if(!box)return;
  try{
   const res=await fetch('/api/music',{credentials:'same-origin',cache:'no-store'});
   const list=await res.json().catch(()=>[]);
   if(!box.isConnected)return;
   if(!Array.isArray(list)||!list.length){
    box.innerHTML='<p class="hint">八音盒里暂时还没有曲目，可切换到「上传新音频」直接上传。</p>';
    return
   }
   box.innerHTML=list.map(t=>{
    const isCur=curUrl&&t.src===curUrl;
    if(isCur&&!selectedLib)selectedLib={name:t.title,url:t.src};
    return `<div class="song-lib-item${isCur?' is-picked':''}" data-src="${esc(t.src)}" data-title="${esc(t.title)}">
     <button type="button" class="song-lib-pick">
      <span class="song-lib-dot" aria-hidden="true"></span>
      <span class="song-lib-meta"><strong>${esc(t.title)}</strong><small>${esc(t.artist||'白日梦咖啡馆')}</small></span>
     </button>
     <button type="button" class="minor song-lib-play" data-play="${esc(t.src)}">▶ 试听</button>
    </div>`
   }).join('');
   box.querySelectorAll('.song-lib-pick').forEach(btn=>{
    btn.onclick=()=>{
     const row=btn.closest('.song-lib-item');
     box.querySelectorAll('.song-lib-item').forEach(r=>r.classList.remove('is-picked'));
     row.classList.add('is-picked');
     selectedLib={name:row.dataset.title,url:row.dataset.src};
     $('#songAlert').textContent=''
    }
   });
   box.querySelectorAll('.song-lib-play').forEach(btn=>{
    btn.onclick=()=>togglePreview(btn.dataset.play,btn,'▶ 试听')
   })
  }catch{
   if(box.isConnected)box.innerHTML='<p class="hint">暂时未能读取八音盒曲库，请切换到「上传新音频」或稍后再试。</p>'
  }
 })();

 const fileInput=$('#songUploadInput');
 fileInput.onchange=()=>{
  if(localPreviewUrl){URL.revokeObjectURL(localPreviewUrl);localPreviewUrl=''}
  const f=fileInput.files&&fileInput.files[0];
  const row=$('#songPickedRow');
  if(!f){row.hidden=true;return}
  const mb=(f.size/(1024*1024)).toFixed(2);
  $('#songPickedInfo').textContent=`已选：${f.name}（${mb} MB）`;
  row.hidden=false;
  localPreviewUrl=URL.createObjectURL(f);
  $('#songTestPicked').onclick=e=>togglePreview(localPreviewUrl,e.currentTarget,'▶ 本地试听');
  $('#songAlert').textContent=''
 };

 $('#songCancelBtn').onclick=()=>{
  if(localPreviewUrl){URL.revokeObjectURL(localPreviewUrl);localPreviewUrl=''}
  back()
 };
 $('#songSaveBtn').onclick=async()=>{
  const btn=$('#songSaveBtn'),alertEl=$('#songAlert');
  alertEl.textContent='';
  const next={...data};
  btn.disabled=true;
  const origTxt=btn.textContent;
  try{
   stopPreviewAudio();
   if(chosenMode==='original'){
    delete next.track
   }else if(chosenMode==='library'){
    if(!selectedLib)throw Error('请先在列表里点选一首曲目，或切换上方标签上传新音频。');
    next.track={name:selectedLib.name.slice(0,255),url:selectedLib.url}
   }else if(chosenMode==='upload'){
    const song=fileInput.files&&fileInput.files[0];
    if(!song)throw Error('请先选择一个本地音频文件。');
    const prog=$('#songUpProg'),fill=$('#songUpFill'),txt=$('#songUpText');
    prog.hidden=false;
    btn.textContent='上传中…';
    const uploadedSrc=await uploadRoomAudio(song,pct=>{
     fill.style.width=Math.max(4,pct)+'%';
     txt.textContent=pct>=92?'正在写入云端 R2 存储…':`正在上传音频 ${pct}%…`
    });
    next.track={name:song.name.replace(/\.[^.]+$/,'').slice(0,255)||song.name.slice(0,255),url:uploadedSrc}
   }
   btn.textContent='保存中…';
   await commit(next);
   if(localPreviewUrl){URL.revokeObjectURL(localPreviewUrl);localPreviewUrl=''}
   back()
  }catch(err){
   alertEl.textContent=err.message||'保存失败，请重试。';
   const prog=$('#songUpProg');if(prog)prog.hidden=true
  }finally{
   if(btn.isConnected){btn.disabled=false;btn.textContent=origTxt}
  }
 }
}
function warmEditor(){
 fields('来访时的问候',[
  ['问候方式',data.warm===false?'fixed':'warm',0,[['warm','首次用开场白，以后偶尔换问候'],['fixed','每次都用我的开场白和鲸鱼回应']]],
  ['特别的日子（每年，格式如 07-07）',data.specialDate||'',5,0,true],
  ['那天的问候',data.special||'',80,3,true]
 ],async([mode,specialDate,special])=>{
  if(specialDate&&!validMonthDay(specialDate)||!!specialDate!==!!special)throw Error('请填好月日和问候，或把两项都留空。');
  await commit({...data,warm:mode==='warm',specialDate,special});back()
 },'保存','开启后，清晨、黄昏、深夜和隔了一阵子再来时，可能会有不同的问候。特别日子的问候优先。')
}
function updateMagnet(){
 const line=$('#status');
 line.textContent=data.status;
 const sub=$('#tagline');
 if(!owner){
  line.removeAttribute('role');line.removeAttribute('tabindex');line.onclick=null;line.onkeydown=null;
  if(sub){sub.removeAttribute('role');sub.removeAttribute('tabindex');sub.onclick=null;sub.onkeydown=null}
  const dlgBtn=$('#homeDlgEdit');if(dlgBtn)dlgBtn.remove();
  return
 }
 line.title='点击直接编辑冰箱贴';
 line.setAttribute('role','button');line.tabIndex=0;
 line.onclick=()=>{openQuickEditor(editMagnet)};
 line.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();line.click()}};
 if(sub){
  sub.title='点击直接编辑个人资料与副标题';
  sub.setAttribute('role','button');sub.tabIndex=0;
  sub.onclick=()=>{openQuickEditor(profileEditor)};
  sub.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();sub.click()}}
 }
 if(!$('#homeDlgEdit')&&$('.bubble')){
  const b=document.createElement('button');
  b.type='button';b.id='homeDlgEdit';b.className='owner-chip';
  b.textContent='✎ 改对话';b.title='编辑开场白与话题选项';
  b.onclick=()=>openQuickEditor(dialogEditor);
  $('.bubble').append(b)
 }
}
function openQuickEditor(editorFn){
 const returnHash=location.hash||'#home';
 page.hidden=false;home.hidden=true;
 stack=[];
 down(()=>{
  if(returnHash==='#home'||!returnHash)go('home');
  else renderRoute(false)
 },editorFn)
}
function editMagnet(){
 fields('冰箱贴',[['名字上方的小纸条',data.status,26]],async([status])=>{
  await commit({...data,status});back()
 },'贴好','只放这一张，改完就会换掉旧的。')
}
function recentMarkup(){
 const rows=(data.recent||[]).map((v,i)=>v?'<div><dt>'+ico(['notes','seed','star'][i])+recentLabels[i]+'</dt><dd>'+esc(v)+'</dd></div>':'').join('');
 return rows?'<dl class="recent" aria-label="我的近况">'+rows+'</dl>':''
}
const skies={
 '晴':'<path fill="#ffcd77" d="M5 5h8v8H5zM8 0h2v3H8zM8 15h2v3H8zM0 8h3v2H0zM15 8h3v2h-3zM2 2h2v2H2zM14 2h2v2h-2zM2 14h2v2H2zM14 14h2v2h-2z"/>',
 '多云':'<path fill="#a5d8ff" d="M0 9h3V6h3V3h6v3h3v3h3v5H0z"/>',
 '雨':'<path fill="#99c7fa" d="M0 6h4V3h9v3h4v4H0zm2 6h2v4H2zm6 1h2v4H8zm6-1h2v4h-2z"/>',
 '雪':'<path fill="#ace8ff" d="M8 0h2v18H8zM0 8h18v2H0zM3 3h3v3H3zm9 0h3v3h-3zM3 12h3v3H3zm9 0h3v3h-3zM5 5h8v8H5z"/>',
 '风':'<path fill="#8fdec3" d="M1 5h11V3h-2V1h4v6H1zm2 4h14v2H3zm-2 4h11v5H8v-2h2v-1H1z"/>'
};
function badges(row){
 const mood=moods.indexOf(row.mood),weather=weatherTypes.includes(row.weather);
 if(mood<0&&!weather)return '';
 return '<span class="badges">'+(weather?'<span><svg class="ico" aria-hidden="true" viewBox="0 0 18 18">'+skies[row.weather]+'</svg>'+row.weather+'</span>':'')+
  (mood>=0?'<span>'+ico(['heart','seed','star','home','photos','ask'][mood])+row.mood+'</span>':'')+'</span>'
}
function moodChoice(row){return ['当时的心情',row.mood||'',0,[['','不显示'],...moods.map(v=>[v,v])]]}
function weatherChoice(row){return ['天气',row.weather||'',0,[['','不显示'],...weatherTypes.map(v=>[v,v])]]}


// Cloud persistence backed by main site D1 (/api/room/content) + media/R2 storage.
// On local preview-server.cjs (127.0.0.1 without Pages Functions), falls back smoothly to local preview storage.
const isLocalHost=/^(127\.0\.0\.1|localhost)$/.test(location.hostname||'');
let localPreviewMode=false;
async function commit(obj){
 if(localPreviewMode){
  if(!keep('preview-room-content',obj))throw Error('本地预览存储空间不足。');
  data=obj;update();toast('已保存到本地预览存档 ✓（上线后自动写入云端 D1）');
  return
 }
 const res=await fetch('/api/room/content',{
  method:'PUT',
  credentials:'same-origin',
  headers:{'Content-Type':'application/json',Accept:'application/json'},
  body:JSON.stringify({content:obj})
 });
 const out=await res.json().catch(()=>({}));
 if(!res.ok)throw Error(out.error||'云端保存失败，请确认已登录店长账号。');
 data=obj;
 try{localStorage.setItem('pixel-room-cloud-v1',JSON.stringify(obj))}catch{}
 update();toast('已同步保存到云端 ✓')
}
function download(text,name,type){
 const url=URL.createObjectURL(new Blob([text],{type}));
 const a=document.createElement('a');a.href=url;a.download=name;
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),15000)
}
const sections=['daily','photos','ask'];
const specs={
 daily:[['title','日志标题（留空则自动取首句）',54,0,true],['text','正文',4000,9]],
 photos:[['title','照片标题',75],['description','照片背后的故事（可留空）',2400,6,true]],
 ask:[['question','问题',240,2],['answer','回答',2600,5]]
};
function stripRichMarks(s){
 return String(s||'')
  .replace(/^\s*(?:#{1,3}\s+|>\s*)/gm,'')
  .replace(/(\*\*|__|~~|==)(.+?)\1/g,'$2')
  .replace(/(^|[^\w\\])\*([^*\n]+?)\*(?!\w)/g,'$1$2')
  .replace(/`([^`\n]+?)`/g,'$1')
}
function dailyTitle(post){
 if(post&&typeof post.title==='string'&&post.title.trim())return post.title.trim();
 const first=stripRichMarks(post?.text||'').trim().split(/\r?\n/).find(l=>l.trim()&&!/^-{3,}$/.test(l.trim()))||'';
 return first.length>26?first.slice(0,26)+'…':(first||'无题日志')
}
function renderRichInline(escapedLine){
 return escapedLine
  .replace(/`([^`\n]+?)`/g,'<code class="rich-code">$1</code>')
  .replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>')
  .replace(/__(.+?)__/g,'<u class="rich-u">$1</u>')
  .replace(/~~(.+?)~~/g,'<del class="rich-del">$1</del>')
  .replace(/==(.+?)==/g,'<mark class="rich-mark">$1</mark>')
  .replace(/(^|[^*])\*([^*\n]+?)\*(?!\*)/g,'$1<em>$2</em>')
}
function renderDailyRich(raw){
 const src=String(raw||'').replace(/\r\n?/g,'\n');
 const lines=src.split('\n');
 const out=[];
 let para=[],quote=[];
 const flushPara=()=>{
  if(!para.length)return;
  out.push('<p class="copy rich-p">'+para.map(l=>renderRichInline(esc(l))).join('<br>')+'</p>');
  para=[]
 };
 const flushQuote=()=>{
  if(!quote.length)return;
  out.push('<blockquote class="rich-quote">'+quote.map(l=>renderRichInline(esc(l))).join('<br>')+'</blockquote>');
  quote=[]
 };
 for(const line of lines){
  const t=line.trim();
  if(!t){flushPara();flushQuote();continue}
  if(/^-{3,}$/.test(t)){flushPara();flushQuote();out.push('<hr class="rich-hr">');continue}
  const hm=line.match(/^\s*#{2,3}\s+(.+)$/);
  if(hm){flushPara();flushQuote();out.push('<h3 class="rich-h">'+renderRichInline(esc(hm[1].trim()))+'</h3>');continue}
  const qm=line.match(/^\s*>\s?(.*)$/);
  if(qm){flushPara();quote.push(qm[1]);continue}
  flushQuote();
  para.push(line)
 }
 flushPara();flushQuote();
 return '<div class="rich-body">'+(out.join('')||'<p class="copy"></p>')+'</div>'
}
function attachRichToolbar(ta){
 if(!ta)return;
 const bar=document.createElement('div');
 bar.className='rich-bar';
 bar.setAttribute('role','toolbar');
 bar.setAttribute('aria-label','文字格式工具栏');
 bar.innerHTML=`
  <div class="rich-tools">
   <button type="button" class="rt-btn" data-act="bold" title="加粗 (Ctrl+B)"><b>B</b></button>
   <button type="button" class="rt-btn" data-act="italic" title="斜体 (Ctrl+I)"><i>I</i></button>
   <button type="button" class="rt-btn" data-act="underline" title="下划线"><u>U</u></button>
   <button type="button" class="rt-btn" data-act="strike" title="删除线"><s>S</s></button>
   <button type="button" class="rt-btn" data-act="mark" title="荧光笔高亮">高亮</button>
   <button type="button" class="rt-btn" data-act="heading" title="小标题">标题</button>
   <button type="button" class="rt-btn" data-act="quote" title="引用块">❝</button>
   <button type="button" class="rt-btn" data-act="hr" title="分割线">―</button>
  </div>
  <button type="button" class="rt-btn is-preview-toggle" id="richPreviewToggle" aria-pressed="false">预览</button>
 `;
 const preview=document.createElement('div');
 preview.className='rich-preview paper daily-paper';
 preview.hidden=true;
 ta.before(bar);
 ta.after(preview);

 const fireInput=()=>{
  ta.dispatchEvent(new Event('input',{bubbles:true}));
  if(!preview.hidden)preview.innerHTML=renderDailyRich(ta.value)
 };
 const wrapInline=(open,close,placeholder)=>{
  const s=ta.selectionStart,e=ta.selectionEnd,val=ta.value;
  const sel=val.slice(s,e);
  // 若已包裹同类符号，再次点击自动取消包裹
  if(sel&&val.slice(Math.max(0,s-open.length),s)===open&&val.slice(e,e+close.length)===close){
   ta.value=val.slice(0,s-open.length)+sel+val.slice(e+close.length);
   ta.setSelectionRange(s-open.length,e-open.length);
   ta.focus();fireInput();return
  }
  const inner=sel||placeholder;
  const ins=open+inner+close;
  ta.value=val.slice(0,s)+ins+val.slice(e);
  ta.setSelectionRange(s+open.length,s+open.length+inner.length);
  ta.focus();fireInput()
 };
 const toggleLinePrefix=(prefix,placeholder)=>{
  const s=ta.selectionStart,e=ta.selectionEnd,val=ta.value;
  const lineStart=val.lastIndexOf('\n',Math.max(0,s-1))+1;
  const lineEndIdx=val.indexOf('\n',e);
  const lineEnd=lineEndIdx<0?val.length:lineEndIdx;
  const chunk=val.slice(lineStart,lineEnd);
  if(!chunk.trim()){
   const ins=prefix+placeholder;
   ta.value=val.slice(0,lineStart)+ins+val.slice(lineEnd);
   ta.setSelectionRange(lineStart+prefix.length,lineStart+ins.length);
   ta.focus();fireInput();return
  }
  const lines=chunk.split('\n');
  const allHave=lines.every(l=>l.startsWith(prefix));
  const nextChunk=lines.map(l=>allHave?l.slice(prefix.length):(prefix+l)).join('\n');
  ta.value=val.slice(0,lineStart)+nextChunk+val.slice(lineEnd);
  ta.setSelectionRange(lineStart,lineStart+nextChunk.length);
  ta.focus();fireInput()
 };
 const insertHr=()=>{
  const s=ta.selectionStart,e=ta.selectionEnd,val=ta.value;
  const before=val.slice(0,s),after=val.slice(e);
  const lead=before&&!before.endsWith('\n\n')?(before.endsWith('\n')?'\n':'\n\n'):'';
  const tail=after&&!after.startsWith('\n\n')?(after.startsWith('\n')?'\n':'\n\n'):'\n\n';
  const ins=lead+'---'+tail;
  ta.value=before+ins+after;
  const pos=s+ins.length;
  ta.setSelectionRange(pos,pos);
  ta.focus();fireInput()
 };

 const runAction=act=>{
  if(!preview.hidden)togglePreview(false);
  if(act==='bold')wrapInline('**','**','加粗文字');
  else if(act==='italic')wrapInline('*','*','斜体文字');
  else if(act==='underline')wrapInline('__','__','下划线文字');
  else if(act==='strike')wrapInline('~~','~~','删除线文字');
  else if(act==='mark')wrapInline('==','==','重点高亮');
  else if(act==='heading')toggleLinePrefix('## ','小标题');
  else if(act==='quote')toggleLinePrefix('> ','引用一句话…');
  else if(act==='hr')insertHr()
 };
 const toggleBtn=bar.querySelector('#richPreviewToggle');
 const togglePreview=on=>{
  const showPrev=typeof on==='boolean'?on:preview.hidden;
  preview.hidden=!showPrev;
  ta.hidden=showPrev;
  toggleBtn.setAttribute('aria-pressed',String(showPrev));
  toggleBtn.textContent=showPrev?'继续编辑':'预览';
  if(showPrev){
   preview.innerHTML=ta.value.trim()?renderDailyRich(ta.value):'<p class="hint" style="color:#7c6374;margin:0">还没有输入正文…</p>'
  }else{
   ta.focus()
  }
 };
 bar.querySelectorAll('[data-act]').forEach(b=>{
  b.addEventListener('mousedown',e=>e.preventDefault());
  b.addEventListener('click',()=>runAction(b.dataset.act))
 });
 toggleBtn.addEventListener('click',()=>togglePreview());
 ta.addEventListener('keydown',e=>{
  if(!(e.ctrlKey||e.metaKey)||e.altKey)return;
  const k=e.key.toLowerCase();
  if(k==='b'){e.preventDefault();runAction('bold')}
  else if(k==='i'){e.preventDefault();runAction('italic')}
  else if(k==='u'){e.preventDefault();runAction('underline')}
 })
}
function validPhotoUrl(u){
 return typeof u==='string'&&(/^\/api\/media\/\d+$/.test(u)||/^https:\/\/[^\s]+$/i.test(u)||/^data:image\/(png|webp|jpeg);base64,[a-zA-Z0-9+/=]+$/.test(u))
}
// 字段级安全合并：即使云端个别旧字段超长或缺失，也只对该字段兜底，绝不把整站数据静默回滚成默认模板！
function sanitizeRoomContent(raw){
 const base=clone(DEFAULT_BOOT.content);
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return base;
 const pickStr=(v,max,fallback)=>(typeof v==='string'&&v.trim().length>0)?v.trim().slice(0,max):fallback;
 const pickOpt=(v,max,fallback)=>(typeof v==='string')?v.trim().slice(0,max):fallback;
 base.status=pickStr(raw.status,26,base.status);
 base.tagline=pickStr(raw.tagline,30,base.tagline);
 base.bio=pickStr(raw.bio,2400,base.bio);
 base.site=pickStr(raw.site,2400,base.site);
 base.greeting=pickStr(raw.greeting,100,base.greeting);
 base.whale=pickStr(raw.whale,100,base.whale);
 base.restLabel=pickOpt(raw.restLabel,16,base.restLabel);
 base.restReply=pickOpt(raw.restReply,60,base.restReply);
 base.warm=typeof raw.warm==='boolean'?raw.warm:base.warm;
 if(raw.specialDate&&validMonthDay(raw.specialDate)&&typeof raw.special==='string'&&raw.special.trim()){
  base.specialDate=raw.specialDate;base.special=raw.special.trim().slice(0,80)
 }
 if(Array.isArray(raw.recent)&&raw.recent.length===3){
  base.recent=raw.recent.map(x=>typeof x==='string'?x.trim().slice(0,36):'')
 }
 if(raw.track&&typeof raw.track==='object'&&typeof raw.track.url==='string'&&raw.track.url.trim()){
  const u=raw.track.url.trim();
  const ok=/^\/api\/music\/file\/[^\s]+$/.test(u)||/^https:\/\/[^\s]+$/i.test(u)||/^blob:/.test(u)||/^data:audio\//.test(u);
  if(ok)base.track={name:String(raw.track.name||'房间单曲').trim().slice(0,255),url:u}
 }
 if(Array.isArray(raw.choices)&&raw.choices.length===3){
  base.choices=raw.choices.map((c,i)=>{
   const fb=base.choices[i];
   if(!c||typeof c!=='object')return fb;
   const target=['',...Object.keys(labels)].includes(c.target)?c.target:(c.target==='notes'?'daily':fb.target);
   return {label:pickStr(c.label,14,fb.label),reply:pickStr(c.reply,120,fb.reply),target}
  })
 }
 for(const key of sections){
  if(!Array.isArray(raw[key]))continue;
  base[key]=raw[key].filter(r=>r&&typeof r==='object').map(r=>{
   const clean={...r};
   if(typeof clean.id==='string'&&clean.id.trim())clean.id=clean.id.trim().slice(0,40);
   else delete clean.id;
   if(clean.mood&&!moods.includes(clean.mood))clean.mood='';
   if(clean.weather&&!weatherTypes.includes(clean.weather))clean.weather='';
   if(clean.date)clean.date=String(clean.date).slice(0,24);
   if(key==='daily'&&typeof clean.title==='string')clean.title=clean.title.trim().slice(0,54);
   if(key==='photos'){
    if(clean.url&&!validPhotoUrl(clean.url)&&!/^blob:/.test(clean.url))delete clean.url;
    if(!clean.url&&![0,1,2].includes(clean.sky))clean.sky=0
   }
   return clean
  })
 }
 return base
}
function makeStableId(){
 return 'r'+Date.now().toString(36)+Math.random().toString(36).slice(2,6)
}
function validate(o){
 const valid=(s,n)=>typeof s==='string'&&s.trim().length>0&&s.length<=n;
 if(!o||!valid(o.bio,2400)||!valid(o.site,2400)||!valid(o.status,26)||!validExtra(o,valid)||!valid(o.tagline,30)||!valid(o.whale,100)||!valid(o.greeting,100))return false;
 if(!Array.isArray(o.choices)||o.choices.length!==3||!o.choices.every(c=>valid(c.label,14)&&valid(c.reply,120)&&['',...Object.keys(labels)].includes(c.target)))return false;
 return sections.every(key=>Array.isArray(o[key])&&o[key].every(row=>
  (!row.mood||moods.includes(row.mood))&&(!row.weather||weatherTypes.includes(row.weather))&&
  specs[key].every(([k,,n,,optional])=>optional&&(row[k]===undefined||row[k]==='')||valid(row[k],n))&&(!row.date||valid(row.date,24))&&
  (key!=='photos'||(row.url?validPhotoUrl(row.url):[0,1,2].includes(row.sky)))
 ))
}
panels.studio=function(){
 const options=[['magnet','冰箱贴'],['profile','近况、个人资料和网站说明'],['dialog','开场白和对话选项'],['welcome','来访时的问候'],['song','房间里的音乐'+(data.track?.name?' · '+data.track.name.slice(0,18):'')],...sections.map(key=>[key,labels[key]+'　'+data[key].length])];
 show('布置主页','<div>'+options.map(([id,name])=>'<button class="rowbtn" data-edit="'+id+'">'+esc(name)+'</button>').join('')+'</div>'+
 '<p class="hint">已接入店长云端存档：所有修改保存后即实时同步至线上；浏览各栏目时也可直接点条目旁的按钮「就地编辑」。</p>');
 all('[data-edit]').forEach(b=>b.onclick=()=>down(panels.studio,()=>{
  const k=b.dataset.edit;
  const editors={magnet:editMagnet,profile:profileEditor,dialog:dialogEditor,welcome:warmEditor,song:songEditor};
  if(editors[k])editors[k]();else editList(k)
 }));
 actions([['备份内容',()=>download(JSON.stringify(data),'NanaNo-backup.json','application/json'),'btn alt'],['导入备份',()=>down(panels.studio,restore),'minor']])
};
async function uploadDataUrlPhoto(dataUrl,name){
 const m=String(dataUrl||'').match(/^data:(image\/(?:png|webp|jpeg));base64,([A-Za-z0-9+/=]+)$/);
 if(!m)return dataUrl;
 const res=await fetch('/api/media',{
  method:'POST',credentials:'same-origin',
  headers:{'Content-Type':'application/json',Accept:'application/json'},
  body:JSON.stringify({name:name||'room-photo.webp',type:m[1],data:m[2]})
 });
 const out=await res.json().catch(()=>({}));
 if(!res.ok||!out.url)throw Error(out.error||'照片上传云端图库失败，请稍后重试。');
 return out.url
}
function restore(){
 fields('导入备份',['<label>选择本站导出的 JSON 文件<input id="backup" type="file" accept=".json" required></label>'],async()=>{
  let obj;
  try{obj=JSON.parse(await $('#backup').files[0].text());if(!validate(obj))throw Error()}catch{throw Error('不能读取这份备份，请选择从布置主页导出的 JSON 文件。')}
  if(confirm('将用备份替换当前云端主页内容，确定继续吗？')){
   const migrated=clone(obj);
   for(const p of (migrated.photos||[])){
    if(p.url&&p.url.startsWith('data:image/'))p.url=await uploadDataUrlPhoto(p.url,(p.title||'photo')+'.webp')
   }
   if(migrated.track&&migrated.track.url&&migrated.track.url.startsWith('data:audio/')){
    const blob=await (await fetch(migrated.track.url)).blob();
    const file=new File([blob],migrated.track.name||'room.mp3',{type:blob.type||'audio/mpeg'});
    migrated.track.url=await uploadRoomAudio(file)
   }
   await commit(migrated);back()
  }
 },'导入并替换','导入会覆盖当前云端内容，建议先备份。旧版含内嵌图片/音频的备份会自动转为站内云存储。')
}
function profileEditor(){
 fields('个人资料和网站说明',[['名字下方的介绍',data.tagline,30],['关于我',data.bio,2400,6],['关于本站',data.site,2400,4],
  '<fieldset><legend>最近的我（留空即可隐藏这一行）</legend>',...recentLabels.map((v,i)=>[v,data.recent?.[i]||'',36,0,true]),'</fieldset>'],async([tagline,bio,site,...recent])=>{
  await commit({...data,recent,tagline,bio,site});back()
 })
}
function dialogEditor(){
 const defs=[['首页开场白',data.greeting,100,2],['点小鲸鱼时的回应',data.whale,100,2],
  '<fieldset><legend>一起发呆</legend>',['第四个选项',data.restLabel||'我想在这里坐一会儿。',16],
  ['风景出现前的回应',data.restReply||'好呀，我也想发会儿呆。我们一起看看天空吧。',60,3],'</fieldset>'];
 const links=[['','仅对话'],...Object.entries(labels)];
 data.choices.forEach((c,i)=>defs.push('<fieldset><legend>话题 '+(i+1)+'</legend>',['访客选项',c.label,14],['我的回答',c.reply,120,3],['回答后可打开',c.target,0,links],'</fieldset>'));
 fields('开场白和对话选项',defs,async([greeting,whale,restLabel,restReply,...values])=>{
  const choices=[0,3,6].map(i=>({label:values[i],reply:values[i+1],target:values[i+2]}));
  await commit({...data,greeting,whale,restLabel,restReply,choices});back()
 })
}
function editList(key){
 const items=data[key],parent=()=>editList(key);
 show('管理'+labels[key],'<button id="add" class="btn">添加'+(key==='ask'?'公开问答':key==='photos'?'照片':labels[key])+'</button>'+
 (key==='ask'?'<p class="hint">这里编辑随网站发布的常见问答。读者发来的问题请在提问箱里管理。</p>':'')+
 items.map(item=>'<div class="item"><p>'+esc((item.title||item.question||item.text).slice(0,80))+'</p></div>').join(''));
 $('#add').onclick=()=>down(parent,()=>editItem(key,-1));
 all('.item').forEach((el,i)=>{
  const options=[['编辑',()=>down(parent,()=>editItem(key,i)),'minor']];
  if(i>0)options.push(['移到最前',()=>change(i,false),'minor']);
  options.push(['删除',()=>change(i,true),'minor']);
  actions(options,el)
 });
 async function change(i,remove){
  if(remove&&!confirm('确定删除这条内容吗？'))return;
  const list=items.slice(),item=list.splice(i,1)[0];
  if(!remove)list.unshift(item);
  try{await commit({...data,[key]:list});parent()}catch(e){alert(e.message)}
 }
}
async function imageData(file,onStatus){
 const src=URL.createObjectURL(file);
 try{
  if(onStatus)onStatus('正在压缩照片…',30);
  const img=new Image();img.src=src;
  await img.decode();
  let maxSide=1600,quality=.85,dataUrl='',w=1,h=1;
  for(let attempt=0;attempt<6;attempt++){
   const f=Math.min(1,maxSide/Math.max(img.naturalWidth,img.naturalHeight)),c=document.createElement('canvas');
   w=c.width=Math.max(1,Math.round(img.naturalWidth*f));h=c.height=Math.max(1,Math.round(img.naturalHeight*f));
   c.getContext('2d').drawImage(img,0,0,w,h);
   dataUrl=c.toDataURL('image/webp',quality);
   if(!dataUrl.startsWith('data:image/webp'))dataUrl=c.toDataURL('image/jpeg',quality);
   const rawBytes=Math.floor((dataUrl.length-dataUrl.indexOf(',')-1)*3/4);
   if(rawBytes<=640000)break;
   if(quality>.6)quality-=.12;else maxSide=Math.round(maxSide*.76)
  }
  if(localPreviewMode){
   if(onStatus)onStatus('本地预览图片已就绪',100);
   return dataUrl
  }
  if(onStatus)onStatus('正在上传照片到云图库…',75);
  const mime=dataUrl.startsWith('data:image/webp')?'image/webp':'image/jpeg';
  const b64=dataUrl.slice(dataUrl.indexOf(',')+1);
  const res=await fetch('/api/media',{
   method:'POST',credentials:'same-origin',
   headers:{'Content-Type':'application/json',Accept:'application/json'},
   body:JSON.stringify({name:(file.name||'room-photo').slice(0,120),type:mime,width:w,height:h,data:b64})
  });
  const out=await res.json().catch(()=>({}));
  if(!res.ok||!out.url)throw Error(out.error||'照片上传失败，请确认已登录店长账号。');
  if(onStatus)onStatus('上传完成',100);
  return out.url
 }catch(e){throw Error(e&&e.message&&(e.message.includes('失败')||e.message.includes('太大'))?e.message:'图片未能读取，请选择 JPG、PNG 或 WebP 文件。')}finally{URL.revokeObjectURL(src)}
}
function editItem(key,i){
 const row=data[key][i]||{},isPhoto=key==='photos',withDate=key!=='ask';
 const defs=specs[key].map(([k,label,max,rows,opt])=>[label,row[k]||'',max,rows,opt]);
 if(key==='daily'||isPhoto)defs.push(moodChoice(row));
 if(key==='daily')defs.push(weatherChoice(row));
 if(withDate)defs.push([isPhoto?'拍摄日期（可留空）':'日期（可留空）',i>=0||isPhoto?row.date||'':new Date().toLocaleDateString('sv-SE'),24,0,true]);
 if(isPhoto){
  const curThumb=i>=0?`<img id="photoPreviewImg" class="photo-edit-thumb" src="${photoSrc(row)}" alt="当前照片预览">`:`<img id="photoPreviewImg" class="photo-edit-thumb" hidden alt="新照片预览">`;
  defs.unshift('<label>'+(i<0?'选择一张照片':'更换图片（可选）')+'<input type="file" accept="image/png,image/jpeg,image/webp" '+(i<0?'required':'')+'></label>'+curThumb)
 }
 const draftKey=key==='daily'?(key+'-'+(i>=0?itemID(row):'new')):'';
 fields((i<0?'添加':'编辑')+(isPhoto?'照片':key==='ask'?'公开问答':labels[key]),defs,async(vals,{setStatus})=>{
  let next={...row,id:row.id||itemID(row&&Object.keys(row).length?row:{_n:makeStableId()})||makeStableId()};
  if(i<0)next.id=makeStableId();
  specs[key].forEach(([k],n)=>next[k]=vals[n]);
  if(withDate)next.date=vals.at(-1);
  if(key==='daily'){next.mood=vals.at(-3);next.weather=vals.at(-2)}
  if(isPhoto)next.mood=vals.at(-2);
  if(isPhoto){
   const f=$('form input[type=file]')?.files?.[0];
   if(f){next.url=await imageData(f,setStatus);delete next.sky}
  }
  setStatus('正在同步保存到云端…');
  const list=data[key].slice();
  if(i<0)list.unshift(next);else list[i]=next;
  await commit({...data,[key]:list});
  if($('form'))back()
 },'保存',isPhoto?'照片会自动压缩并上传至站内云图库，保存后即对所有访客可见。':(key==='daily'?'支持顶部工具栏或快捷键（Ctrl+B 加粗 / Ctrl+I 斜体 / Ctrl+U 下划线），也可随时点「预览」查看信纸效果。':''),{draftKey});
 if(key==='daily')attachRichToolbar($('form textarea'));
 if(isPhoto){
  const fi=$('form input[type=file]');
  if(fi)fi.onchange=e=>{
   const f=e.target.files?.[0];
   if(!f)return;
   const titleInput=$('form input:not([type=file])');
   if(titleInput&&!titleInput.value.trim())titleInput.value=f.name.replace(/\.[^.]*$/,'').slice(0,75);
   const imgEl=$('#photoPreviewImg');
   if(imgEl){
    const u=URL.createObjectURL(f);
    imgEl.src=u;imgEl.hidden=false;
    imgEl.onload=()=>URL.revokeObjectURL(u)
   }
  }
 }
}
async function quickMutateItem(key,i,mode){
 if(mode==='delete'){
  if(!confirm('确定删除这条内容吗？'))return;
  const list=data[key].slice();list.splice(i,1);
  try{await commit({...data,[key]:list});renderRoute(false)}catch(e){toast(e.message)}
  return
 }
 if(mode==='pin'&&i>0){
  const list=data[key].slice();const [item]=list.splice(i,1);list.unshift(item);
  try{await commit({...data,[key]:list});renderRoute(false);toast('已置顶到最前 ✓')}catch(e){toast(e.message)}
 }
}
async function hydrateCloud(){
 const wantedHash=location.hash;
 const prevSig=JSON.stringify(data);
 try{
  const res=await fetch('/api/room/content',{credentials:'same-origin',cache:'no-store',headers:{Accept:'application/json'}});
  if(res.ok){
   const payload=await res.json();
   const ownerChanged=owner!==!!payload.owner;
   owner=!!payload.owner;
   $('#studio').hidden=!owner;
   let contentChanged=false;
   if(payload.content){
    const next=sanitizeRoomContent(payload.content);
    const nextSig=JSON.stringify(next);
    if(nextSig!==prevSig){data=next;contentChanged=true}
    try{localStorage.setItem('pixel-room-cloud-v1',nextSig)}catch{}
   }
   if(contentChanged||ownerChanged)update();
   if(!$('form')){
    if(wantedHash==='#studio'&&owner){renderRoute(false);return}
    if((contentChanged||ownerChanged)&&!home.hidden)renderRoute(false);
    else if((contentChanged||ownerChanged)&&home.hidden)renderRoute(false)
   }
   return
  }
  if(res.status===404&&isLocalHost){
   localPreviewMode=true;
   try{
    const mr=await fetch('/api/me',{credentials:'same-origin',cache:'no-store',headers:{Accept:'application/json'}});
    if(mr.ok){
     const me=await mr.json();
     owner=!!(me&&me.user&&me.user.role==='admin')
    }
   }catch{}
   $('#studio').hidden=!owner;
   const saved=local('preview-room-content',null);
   if(saved)data=sanitizeRoomContent(saved);
   update();
   if(!$('form')){
    if(wantedHash==='#studio'&&owner){renderRoute(false);return}
    if(!home.hidden)return;
    renderRoute(false)
   }
  }
 }catch{}
}

// One offline document, one address for each destination.
const icons={
 home:'<path fill="#ffb398" d="M1 7h2V5h2V3h2V1h4v2h2v2h2v2h2v3h-3v6H4v-6H1Z"/><path fill="#ffe3a7" d="M5 8h2V6h4v2h2v8H5Z"/><path fill="#7e4863" d="M8 11h3v5H8Z"/>',
 bio:'<path fill="#f3c3a4" d="M6 2h6v2h2v5h-2v2H6V9H4V4h2Z"/><path fill="#b8acff" d="M5 11h8v1h2v2h1v3H2v-3h1v-2h2Z"/><path fill="#644e87" d="M5 3V2h2V1h5v2h2v4h-2V5H9V4H8v2H5v2H4V3Z"/>',
 daily:'<path fill="#98eddb" d="M2 2h14v2h2v9h-2v1H8v2H6v1H4v-3H2v-1H0V4h2Z"/><path fill="#2b4555" d="M3 7h2v2H3zm5 0h2v2H8zm5 0h2v2h-2z"/>',
 notes:'<path fill="#ffba79" d="M1 2h6v1h4V2h6v13h-6v1H7v-1H1Z"/><path fill="#fff1b6" d="M2 2h5v1h1v10H2Zm8 1h1V2h5v11h-6Z"/><path fill="#ed777d" d="M12 2h2v6h-2z"/>',
 photos:'<path fill="#b6dfff" d="M1 3h5V1h6v2h5v2h1v10h-1v1H1v-1H0V5h1Z"/><path fill="#415481" d="M6 6h6v1h1v6h-2v1H7v-1H5V7h1Z"/><path fill="#78ceda" d="M7 8h4v4H7z"/><path fill="#fff" d="M7 8h2v2H7zm7 -3h2v1h-2z"/>',
 ask:'<path fill="#ffbdcb" d="M0 3h18v13H0Z"/><path fill="#a1577b" d="M0 4h3v2h3v2h6V6h3V4h3v2h-2v2h-3v2H5V8H2V6H0Z"/><path fill="#ffe8ae" d="M6 8h6v4H6Z"/>',
 heart:'<path fill="#ff9ca9" d="M2 2h5v2h4V2h5v2h2v5h-2v2h-2v2h-2v2h-2v2H8v-2H6v-2H4v-2H2V9H0V4h2Z"/><path fill="#fff6df" d="M3 4h3v2H3Z"/>',
 star:'<path fill="#ffd876" d="M8 0h2v3h2v3h6v3h-2v2h-2v3h1v3h-3v-2h-2v-1H8v1H6v2H3v-3h1v-3H2V9H0V6h6V3h2Z"/>',
 seed:'<path fill="#7ccca7" d="M0 4h5v1h2v2h2V5h2V3h2V2h5v4h-2v2h-2v1h-4v5H8v-4H4V9H2V7H0Z"/><path fill="#ef9c7e" d="M3 12h12v2h-1v3H4v-3H3Z"/>'
};
const ico=k=>'<svg aria-hidden="true" viewBox="0 0 18 18" class="ico" shape-rendering="crispEdges">'+icons[k]+'</svg>';
const navItems={home:'主页',bio:'关于',daily:'碎碎念',photos:'相册',ask:'信箱'};
$('nav').innerHTML=Object.entries(navItems).map(([key,label])=>'<a href="#'+key+'">'+ico(key)+'<span>'+label+'</span></a>').join('');
$('nav').addEventListener('click',e=>{
 const a=e.target.closest('a');
 if(a&&!canLeaveForm())e.preventDefault()
});
window.addEventListener('beforeunload',e=>{
 if(activeFormDirty()){e.preventDefault();e.returnValue=''}
});
let current={},slideshow;
function go(key){
 if(location.hash==='#'+key)renderRoute();
 else location.hash=key
}
function enterPage(el){
 if(reduced.matches)return;
 for(const a of el.getAnimations())a.cancel();
 el.animate([{opacity:.04,transform:'translateY(14px)'},{opacity:1,transform:'translateY(0)'}],{duration:390,easing:'cubic-bezier(.18,.8,.26,1)'})
}
const itemKeys=new WeakMap();
function itemID(item){
 if(item&&typeof item.id==='string'&&item.id.trim())return item.id.trim();
 if(itemKeys.has(item))return itemKeys.get(item);
 let hash=2166136261;
 // Captions may change without breaking existing photo links and likes.
 const key=JSON.stringify(item,(k,v)=>k==='description'||k==='mood'||k==='weather'||(k==='date'&&(item.url||item.sky!=null))?undefined:v);
 for(let j=0;j<key.length;j++)hash=Math.imul(hash^key.charCodeAt(j),16777619);
 const keyID=(hash>>>0).toString(36);itemKeys.set(item,keyID);return keyID
}
function readRoute(){
 const [key,id]=location.hash.slice(1).split('/');
 const section=Object.prototype.hasOwnProperty.call(labels,key)||owner&&key==='studio'?key:'home';
 let index=-1;
 if(id&&(section==='photos'||section==='daily'))index=data[section].findIndex(item=>itemID(item)===id);
 return {section,detail:index!==-1,index}
}
function renderRoute(animate=true){
 clearInterval(slideshow);stack=[];current=readRoute();
 const {section:key,index}=current,front=key==='home';
 const active=key==='site'?'bio':key;
 for(const a of all('nav a')){
  if(a.hash==='#'+active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')
 }
 document.body.dataset.section=key;
 page.replaceChildren();page.hidden=front;home.hidden=!front;
 window.scrollTo(0,0);
 if(front){nameplate(0);cycleNames()}
 else{
  clearTimeout(nameTimer);
  if(key==='studio')panels.studio();
  else views[key](index)
 }
 document.title=(index>=0?(key==='daily'?dailyTitle(data.daily[index]):data[key][index].title):labels[key]||(front?'生活存档':'布置主页'))+' · NanaNo';
 if(animate){
  (front?home:page).focus({preventScroll:true});
  if(key!=='studio')enterPage(front?home:page)
 }
}
let pageTransition;
window.addEventListener('hashchange',()=>{
 if(!intro.hidden)dismiss();
 if(location.hash==='#rest'){
  if(home.hidden)renderRoute(false);
  openCove(true);return
 }
 if(coveActive){
  const front=readRoute().section==='home';
  closeCove(!front);
  if(front)return
 }
 if(reduced.matches||!document.startViewTransition){renderRoute();return}
 pageTransition?.skipTransition();
 // Separate captures keep each page at its own bounds, even when both use #page.
 const outgoing=home.hidden?page:home;
 outgoing.style.viewTransitionName='leaving';
 pageTransition=document.startViewTransition(()=>{
  outgoing.style.viewTransitionName='';
  renderRoute(false);
  const incoming=home.hidden?page:home;
  incoming.style.viewTransitionName='entering';
  incoming.focus({preventScroll:true})
 });
 const active=pageTransition;
 active.finished.finally(()=>{
  if(pageTransition===active){
   page.style.viewTransitionName=home.style.viewTransitionName='';
   pageTransition=null
  }
 })
});
if('scrollRestoration' in history)history.scrollRestoration='manual';
function head(key,subtitle,action=''){
 return '<div class="pagetop"><div><h2>'+ico(key==='site'?'star':key)+labels[key]+'</h2><p>'+subtitle+'</p></div><div class="controls">'+action+'</div></div>'
}
function newBtn(key){
 const label={daily:'写碎碎念',photos:'添加照片'}[key];
 return owner?'<button class="btn" id="post">＋ '+label+'</button>':''
}
function bindNew(key){
 if($('#post'))$('#post').onclick=()=>down(()=>renderRoute(false),()=>editItem(key,-1))
}
function heart(item){
 const key=typeof item==='string'?item:itemID(item);
 return '<button class="like" data-like="'+key+'" aria-label="喜欢" type="button"></button>'
}
function likeButtons(){
 for(const b of all('[data-like]')){
  if(b.onclick)continue;
  const k='liked-'+b.dataset.like;
  const sync=()=>{
   const liked=!!local(k,false);
   b.setAttribute('aria-pressed',liked);b.setAttribute('aria-label',liked?'取消喜欢':'喜欢');
   b.innerHTML=ico('heart')+(liked?'已喜欢':'喜欢')
  };
  sync();b.title='喜欢仅记在本机';
  b.onclick=()=>{if(keep(k,!local(k,false)))sync()}
 }
}
function letterBody(s){return '<p class="copy">'+esc(s)+'</p>'}
function dateOf(row){return row.date?esc(row.date):'NanaNo'}
function tileChoice(list){return list[Math.floor(Math.random()*list.length)]}
const views={
 bio(){
  let exprIdx=0;
  warmAvatarsOnce();
  page.innerHTML='<div class="profile"><aside class="pass pass-photo-only"><button type="button" class="porthole id-portrait" id="bioPortrait" aria-label="戳一戳柒乃切换表情" title="戳一戳柒乃，换个表情"><img src="'+AVATARS.calm+'" alt="柒乃"></button></aside><article class="profileText"><div class="inline-head"><h2>'+ico('bio')+'关于</h2>'+(owner?'<button type="button" class="owner-chip" id="editBioBtn">✎ 编辑资料</button>':'')+'</div>'+letterBody(data.bio)+recentMarkup()+'<div class="actions"><a class="btn" href="#daily">最近的碎碎念</a><a href="#site" class="btn alt">关于本站</a></div></article></div>';
  const portrait=$('#bioPortrait');
  if(portrait){
   portrait.onclick=()=>{
    exprIdx=(exprIdx+1)%AVATAR_KEYS.length;
    setPortraitExpr(portrait,AVATAR_KEYS[exprIdx],true)
   }
  }
  if($('#editBioBtn'))$('#editBioBtn').onclick=()=>down(()=>renderRoute(false),profileEditor)
 },
 site(){
  page.innerHTML='<div class="aboutSite">'+head('site','NanaNo 的生活存档',owner?'<button type="button" class="btn alt" id="editSiteBtn">✎ 编辑说明</button>':'')+letterBody(data.site)+'<div class="actions"><a class="btn" href="#bio">回到关于</a><a href="#home" class="minor">去主页</a></div></div>';
  if($('#editSiteBtn'))$('#editSiteBtn').onclick=()=>down(()=>renderRoute(false),profileEditor)
 },
 daily(i){
  if(i>=0)return readDaily(i);
  const picks=data.daily.length>1?'<button class="btn alt" id="pick">随机翻一条</button>':'';
  page.innerHTML=head('daily','想说的小事，像日志一样记在这里。',picks+newBtn('daily'))+
   '<div class="trail">'+(data.daily.map((post,idx)=>{
    const pid=itemID(post),t=dailyTitle(post);
    return '<article class="thought"><div class="dayPin">'+ico(['seed','star','heart'][idx%3])+'</div><div class="dayText is-log-card"><a class="day-link" href="#daily/'+pid+'"><div class="day-meta-row"><time>'+dateOf(post)+'</time>'+badges(post)+'</div><h3 class="day-title">'+esc(t)+'</h3></a><div class="dayFoot"><a class="day-open" href="#daily/'+pid+'">翻阅正文 →</a><div class="dayFoot-r"><button class="like" data-like="'+pid+'"></button>'+(owner?'<span class="owner-inline"><button type="button" class="minor" data-d-edit="'+idx+'">编辑</button>'+(idx>0?'<button type="button" class="minor" data-d-pin="'+idx+'">置顶</button>':'')+'<button type="button" class="minor is-del" data-d-del="'+idx+'">删除</button></span>':'')+'</div></div></div></article>'
   }).join('')||empty('今天还没有写下什么。'))+'</div>';
  likeButtons();bindNew('daily');
  if(owner){
   all('[data-d-edit]').forEach(b=>b.onclick=()=>down(()=>renderRoute(false),()=>editItem('daily',Number(b.dataset.dEdit))));
   all('[data-d-pin]').forEach(b=>b.onclick=()=>quickMutateItem('daily',Number(b.dataset.dPin),'pin'));
   all('[data-d-del]').forEach(b=>b.onclick=()=>quickMutateItem('daily',Number(b.dataset.dDel),'delete'))
  }
  if($('#pick'))$('#pick').onclick=()=>{
   const article=tileChoice(all('.thought'));article.scrollIntoView({behavior:reduced.matches?'instant':'smooth',block:'center'});
   if(!reduced.matches)article.animate([{transform:'translateX(0)'},{transform:'translateX(9px)'},{transform:'translateX(0)'}],{duration:620})
  }
 },
 photos(i){
  if(i>=0)return photograph(i);
  page.innerHTML=head('photos','一些想留住的画面。',(data.photos.length>1?'<button class="btn alt" id="showReel">自动放映</button>':'')+newBtn('photos'))+
   '<div class="lineup">'+(data.photos.map((p,idx)=>'<article class="snapshot"><a class="print" href="#photos/'+itemID(p)+'"><img loading="lazy" src="'+photoSrc(p)+'" alt=""><span>'+esc(p.title)+'</span></a><div class="cardFootRow">'+heart(p)+(owner?'<span class="owner-inline"><button type="button" class="minor" data-p-edit="'+idx+'">编辑</button><button type="button" class="minor is-del" data-p-del="'+idx+'">删除</button></span>':'')+'</div></article>').join('')||empty('相册还是空的。'))+'</div>';
  likeButtons();bindNew('photos');
  if(owner){
   all('[data-p-edit]').forEach(b=>b.onclick=()=>down(()=>renderRoute(false),()=>editItem('photos',Number(b.dataset.pEdit))));
   all('[data-p-del]').forEach(b=>b.onclick=()=>quickMutateItem('photos',Number(b.dataset.pDel),'delete'))
  }
  if($('#showReel'))$('#showReel').onclick=()=>{
   history.pushState(null,'','#photos/'+itemID(data.photos[0]));renderRoute();$('#toggleReel').click()
  }
 },
 ask(){questionPanel()}
};

function readDaily(i){
 const row=data.daily[i];
 page.innerHTML='<div class="reading"><div class="readbar"><a href="#daily">◀　全部碎碎念</a>'+(owner?'<div class="readbar-ops"><button type="button" id="editThisDaily">✎ 编辑本篇</button><button type="button" id="delThisDaily">删除</button></div>':'')+'</div><article class="paper daily-paper"><h2>'+esc(dailyTitle(row))+'</h2><div class="paper-meta"><time>'+dateOf(row)+'</time>'+badges(row)+'</div>'+renderDailyRich(row.text)+'<div class="actions"><button class="like" data-like="'+itemID(row)+'"></button><a href="#daily">返回列表</a></div></article></div>';
 likeButtons();
 if(owner){
  $('#editThisDaily').onclick=()=>down(()=>renderRoute(false),()=>editItem('daily',i));
  $('#delThisDaily').onclick=async()=>{
   if(!confirm('确定删除这篇碎碎念吗？'))return;
   const list=data.daily.slice();list.splice(i,1);
   try{await commit({...data,daily:list});go('daily')}catch(e){toast(e.message)}
  }
 }
}

function photograph(i){
 const n=data.photos.length;
 page.innerHTML='<div class="projector"><div class="readbar"><a href="#photos">◀　所有照片</a>'+(n>1?'<button id="toggleReel" aria-pressed="false">自动放映</button>':'')+'</div>'+
 '<div class="photoSpread"><div class="screen"><img id="picture" alt=""></div>'+
 '<aside class="captionCard"><div class="captionStamp">'+ico('photos')+' NanaNo</div><h2></h2><div id="photoMemory"></div><div id="story"></div><div class="line" id="photoActions"></div></aside></div>'+
 '<div class="filmbar"><button id="prevPhoto" aria-label="上一张">◀</button><small></small><button id="nextPhoto" aria-label="下一张">▶</button></div></div>';
 function display(k){
  i=(k+n)%n;const photo=data.photos[i],id=itemID(photo);
  const el=$('#picture');el.src=photoSrc(photo);el.alt=photo.title;
  $('.captionCard h2').textContent=photo.title;
  $('.filmbar small').textContent=(i+1)+' / '+n;
  $('#photoMemory').innerHTML=(photo.date?'<time>'+esc(photo.date)+'</time>':'')+badges(photo);
  $('#story').innerHTML=photo.description?letterBody(photo.description):(owner?'<p class="blank">给这张照片写几句话吧。</p>':'');
  $('#story').scrollTop=0;
  $('#photoActions').innerHTML=heart(photo)+(owner?'<button class="editCaption">编辑描述</button><button class="editCaption" id="editPhotoFull">换图/改标题</button><button class="editCaption is-del" id="delPhotoBtn">删除</button>':'');
  likeButtons();
  if(owner){
   $('.editCaption').onclick=()=>{pause();captionEditor(i)};
   $('#editPhotoFull').onclick=()=>{pause();down(()=>renderRoute(false),()=>editItem('photos',i))};
   $('#delPhotoBtn').onclick=async()=>{
    pause();
    if(!confirm('确定从相册移除这张照片吗？'))return;
    const list=data.photos.slice();list.splice(i,1);
    try{await commit({...data,photos:list});go('photos')}catch(e){toast(e.message)}
   }
  }
  if(!reduced.matches)for(const node of [el,$('#story'),$('.captionCard h2')])node.animate([{opacity:.25},{opacity:1}],{duration:330});
  current.index=i;document.title=photo.title+' · NanaNo';
  const hash='#photos/'+id;
  if(location.hash!==hash)history.replaceState(null,'',hash)
 }
 function captionEditor(index){
  const currentPhoto=data.photos[index];
  const story=$('#story');
  story.innerHTML='<form id="captionForm"><label>照片描述<textarea rows="6" maxlength="2400" placeholder="拍下这一刻的时候……"></textarea></label><label>拍摄日期（可留空）<input maxlength="24" name="taken"></label><label>当时的心情<select name="mood">'+moodChoice(currentPhoto)[3].map(([v,name])=>'<option value="'+v+'">'+name+'</option>').join('')+'</select></label><div class="actions"><button class="btn">保存</button><button type="button" class="minor">取消</button></div><small role="alert"></small></form>';
  $('#photoActions').hidden=true;$('.filmbar').inert=true;
  if($('#toggleReel'))$('#toggleReel').disabled=true;
  const form=$('#captionForm'),box=form.querySelector('textarea');
  box.value=currentPhoto.description||'';
  form.elements.taken.value=currentPhoto.date||'';form.elements.mood.value=currentPhoto.mood||'';
  $('#photoMemory').hidden=true;box.focus();
  function finish(){
   if(!form.isConnected)return;
   $('#photoMemory').hidden=false;$('#photoActions').hidden=false;$('.filmbar').inert=false;
   if($('#toggleReel'))$('#toggleReel').disabled=false;
   display(index);$('.editCaption').focus({preventScroll:true})
  }
  form.querySelector('.minor').onclick=finish;
  form.onsubmit=async e=>{
   e.preventDefault();
   const photos=data.photos.slice();
   photos[index]={...currentPhoto,description:box.value.trim(),date:form.elements.taken.value.trim(),mood:form.elements.mood.value};
   form.querySelector('.btn').disabled=true;
   try{await commit({...data,photos});finish();toast('照片描述已保存')}
   catch(e){form.querySelector('small').textContent=e.message;form.querySelector('.btn').disabled=false}
  }
 }
 function pause(){
  clearInterval(slideshow);
  if($('#toggleReel')){$('#toggleReel').textContent='自动放映';$('#toggleReel').setAttribute('aria-pressed','false')}
 }
 display(i);
 if(n<2){$('#prevPhoto').hidden=$('#nextPhoto').hidden=true;return}
 $('#prevPhoto').onclick=()=>{pause();display(i-1)};$('#nextPhoto').onclick=()=>{pause();display(i+1)};
 $('#toggleReel').onclick=e=>{
  if(e.currentTarget.getAttribute('aria-pressed')==='true'){pause();return}
  e.currentTarget.setAttribute('aria-pressed','true');e.currentTarget.textContent='暂停放映';
  slideshow=setInterval(()=>{if(!document.hidden)display(i+1)},4300)
 }
}
document.addEventListener('keydown',e=>{
 if(!$('#picture')||$('#captionForm')||e.altKey||e.metaKey)return;
 if(e.key==='ArrowLeft')$('#prevPhoto').click();
 if(e.key==='ArrowRight')$('#nextPhoto').click()
});

// Only server submissions are public. On local preview-server.cjs (404), uses local preview mock inbox.
let mailToken='',mailEpoch=0;
function localPreviewMail(method,body,before){
 const rows=local('preview-room-questions',[]);
 if(method==='GET'){
  const cursor=Number(before||Number.MAX_SAFE_INTEGER);
  const filtered=rows.filter(r=>r.id<cursor&&(owner||!r.hidden)).sort((a,b)=>b.id-a.id);
  return {items:filtered.slice(0,25),more:filtered.length>25,manager:owner,adminEnabled:false}
 }
 if(method==='POST'){
  const q=String(body?.question||'').trim();
  if(!q||q.length>240)throw Error('请填写 1 至 240 字的问题。');
  const nextId=(rows.reduce((m,r)=>Math.max(m,r.id||0),0))+1;
  rows.unshift({id:nextId,question:q,answer:'',created:Date.now(),hidden:false});
  keep('preview-room-questions',rows);
  return {ok:true}
 }
 if(!owner)throw Error('仅限站主操作。');
 const id=Number(body?.id),idx=rows.findIndex(r=>r.id===id);
 if(idx<0)throw Error('问题已移除。');
 if(method==='DELETE')rows.splice(idx,1);
 else if(typeof body?.hidden==='boolean')rows[idx].hidden=body.hidden;
 else{
  const ans=String(body?.answer||'').trim();
  if(!ans||ans.length>2600)throw Error('请填写 1 至 2600 字的回答。');
  rows[idx].answer=ans
 }
 keep('preview-room-questions',rows);
 return {ok:true}
}
async function requestMail(method='GET',body,before){
 if(localPreviewMode)return localPreviewMail(method,body,before);
 const headers={Accept:'application/json'};
 if(body)headers['Content-Type']='application/json';
 if(mailToken)headers.Authorization='Bearer '+mailToken;
 let response,result;
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
 try{
  const params=new URLSearchParams();
  if(before)params.set('before',before);
  params.set('manage','1');
  response=await fetch('/api/room/questions?'+params,{method,credentials:'same-origin',headers,body:body?JSON.stringify(body):undefined,cache:'no-store',signal:controller.signal});
  if(response.status===404&&isLocalHost){
   localPreviewMode=true;
   return localPreviewMail(method,body,before)
  }
  result=await response.json()
 }catch{throw Error('提问服务暂不可用，请检查连接后再试。')}
 finally{clearTimeout(timer)}
 if(!response.ok)throw Error(result.error||'暂时无法完成，请稍后再试。');
 return result
}
function questionPanel(){
 const epoch=++mailEpoch;
 const server=/^https?:$/.test(location.protocol);
 page.innerHTML=head('ask','投信不显示名字。来信和回信，大家都能看到。')+
 '<div class="postoffice"><aside><div class="mailart">'+ico('ask')+ico('heart')+'</div><div id="ask-actions"></div><small id="mailStatus" role="status"></small></aside>'+
 '<section class="mail"><div id="inbox"></div><div id="older"></div><div id="fixedMail"></div></section></div>';
 const inbox=$('#inbox'),older=$('#older'),fixed=$('#fixedMail'),state=$('#mailStatus'),tools=$('#ask-actions');
 const currentBox=()=>inbox.isConnected&&epoch===mailEpoch;
 function envelope(row,key,expanded,manage){
  const el=document.createElement('article');el.className='envelope';
  const date=row.created?new Date(row.created).toLocaleDateString('zh-CN'):'';
  el.innerHTML='<div class="byline">'+(row.id?'匿名访客　'+date+(row.hidden?'　·　仅自己可见':''):'常见问答')+'</div>'+
   (row.answer?'<details '+(expanded?'open':'')+'><summary>'+esc(row.question)+'</summary><p class="copy">'+esc(row.answer)+'</p></details>':'<h3>'+esc(row.question)+'</h3>')+
   '<div class="mailFoot">'+heart(key)+(row.answer?'':'<small>等待回答</small>')+'</div>';
  if(manage){
   const foot=el.querySelector('.mailFoot');
   actions([[row.answer?'修改回答':'回答',()=>down(questionPanel,()=>{
    fields('回答提问',[['匿名访客问「'+esc(row.question)+'」',row.answer,2600,6]],async ([answer])=>{
     await requestMail('PATCH',{id:row.id,answer});if($('.toolbox form'))back()
    },row.hidden?'保存回答':'公开回答',row.hidden?'此条已隐藏，重新公开后访客才能看到。':'保存后所有访客都能看见。')
   }),'minor'],[row.hidden?'重新公开':'隐藏',async()=>{
    try{
     const hidden=!row.hidden;
     await requestMail('PATCH',{id:row.id,hidden});
     if(currentBox()){
      el.replaceWith(envelope({...row,hidden},key,expanded,manage));likeButtons();
      toast(hidden?'问题和回答已隐藏':'问题和回答已重新公开')
     }
    }catch(e){toast(e.message)}
   },'minor'],['移除',async()=>{
    if(!confirm('移除这条问题及其回答？'))return;
    try{await requestMail('DELETE',{id:row.id});if(currentBox())el.remove()}
    catch(e){toast(e.message)}
   },'minor']],foot)
  }
  return el
 }
 data.ask.forEach((q,i)=>fixed.append(envelope(q,itemID(q),!i,false)));
 likeButtons();
 if(!server){state.textContent='离线版仅展示随站问答。请从服务器打开网站，查看或提交公开问题。';return}
 state.textContent='正在收信…';
 function compose(){
  down(questionPanel,()=>fields('匿名投信',[['想对 NanaNo 说什么或问什么？','',240,6]],async ([question])=>{
   const form=$('form');await requestMail('POST',{question});
   if(form.isConnected){back();toast('已匿名投递，所有人可见')}
  },'匿名公开投递','来信会直接出现在信箱。请勿填写姓名、联系方式等私人信息。'))
 }
 async function load(before){
  const button=before?older.querySelector('button'):tools.querySelector('[data-refresh]');
  if(button)button.disabled=true;
  try{
   const result=await requestMail('GET',undefined,before);
   if(!currentBox())return;
   const manage=!!result.manager;
   if(!before){
    inbox.replaceChildren();tools.replaceChildren();
    const commands=[['匿名投信',compose],['刷新',()=>load(),'minor']];
    actions(commands,tools);tools.lastElementChild.lastElementChild.dataset.refresh='1';
    state.textContent='问题将公开显示。请不要留下私人信息。';
    if(location.hostname!=='127.0.0.1'&&result.adminEnabled){
     actions([[manage?'退出管理':'站主管理',async()=>{
      if(manage){mailToken='';questionPanel();return}
      down(questionPanel,()=>{
       fields('站主管理',['<label>管理密钥<input type="password" required autocomplete="off"></label>'],async ([secret])=>{
        mailToken=secret;
        try{if(!(await requestMail()).manager)throw Error('管理密钥不正确。');back()}
        catch(e){mailToken='';throw e}
       },'进入管理','密钥仅在当前页面内存中使用。')
      })
     },'minor']],tools)
    }
   }
   for(const row of result.items)inbox.append(envelope(row,'public-'+row.id,!before&&row===result.items[0],manage));
   older.replaceChildren();
   if(result.more)actions([['更早的提问',()=>load(result.items.at(-1).id),'minor']],older);
   likeButtons()
  }catch(e){
   if(!currentBox())return;
   state.textContent=e.message;
   if(!before&&!tools.children.length)actions([['重新连接',()=>load(),'btn alt']],tools)
  }finally{if(button)button.disabled=false}
 }
 load()
}

// Blue ink turns into tiles. Their destinations are the actual pixels of the first name.
const intro=$('#intro'),stage=intro.querySelector('canvas'),ctx=stage.getContext('2d');
let introFrame,scene,lastSize,grid,particles,token=0,timeout;
const progress=(n,a,b)=>Math.max(0,Math.min(1,(n-a)/(b-a)));
const ease=f=>f*f*(3-2*f);
function dismiss(){
 token++;cancelAnimationFrame(introFrame);clearTimeout(timeout);
 document.body.classList.remove('loading');$('.site').inert=false;intro.hidden=true;
 $('.site').style.opacity='';ctx.clearRect(0,0,stage.width,stage.height);scene=particles=grid=null;
 nameplate(0);cycleNames();worldClock()
}
function prepare(){
 const factor=Math.min(devicePixelRatio||1,1.75,Math.sqrt(1200000/(innerWidth*innerHeight)));
 const w=stage.width=Math.round(innerWidth*factor),h=stage.height=Math.round(innerHeight*factor);
 const source=document.createElement('canvas');
 scene=makeSignature(source);scene.source=source;scene.resize(w,h);
 grid=document.createElement('canvas');lastSize=innerWidth+'x'+innerHeight;particles=null
}
function distribute(g,w,h){
 const data=g.getImageData(0,0,grid.width,grid.height).data,rnd=seeded(705);
 const list=[],cells=marks[0].cells.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
 for(let i=0;i<data.length;i+=4){
  if(data[i+3]<36)continue;
  const x=(i/4%grid.width+.5)/grid.width,y=(Math.floor(i/4/grid.width)+.5)/grid.height;
  list.push({x:x*w,y:y*h,sort:x+y*.07+rnd()*.055,delay:.11*rnd()+x*.13,arch:(rnd()-.56)*h*.21,offset:(rnd()-.5)*w*.09,
   alpha:Math.min(1,data[i+3]/140),rgb:[data[i],data[i+1],data[i+2]]})
 }
 list.sort((a,b)=>a.sort-b.sort);
 for(let j=0;j<list.length;j++)list[j].dest=cells[Math.floor(j*cells.length/list.length)];
 return list
}
function signatureAt(t){
 if(!scene||lastSize!==innerWidth+'x'+innerHeight)prepare();
 const {width:w,height:h}=stage;
 const fade=ease(progress(t,3.12,3.93)),mix=progress(t,2.31,2.76);
 ctx.clearRect(0,0,w,h);
 $('.site').style.opacity=fade;
 intro.style.setProperty('--veil',1-fade);
 intro.querySelector('span').style.opacity=1-progress(t,2.8,3.25);
 if(!particles)scene.draw(Math.min(t,2.63));
 if(!mix){ctx.drawImage(scene.source,0,0);return}
 const unit=Math.max(2,Math.round(Math.min(w*.84,h*.97,Math.max(w*.5,h*.73))/89));
 const size=Math.max(1,Math.round(unit*mix));
 if(!particles){
  grid.width=Math.round(w/size);grid.height=Math.round(h/size);
  const g=grid.getContext('2d',{willReadFrequently:true});
  g.imageSmoothingQuality='high';g.drawImage(scene.source,0,0,grid.width,grid.height);
  if(mix===1)particles=distribute(g,w,h)
 }
 ctx.imageSmoothingEnabled=false;
 if(!particles){ctx.drawImage(grid,0,0,w,h);return}
 const box=$('#word .current svg').getBoundingClientRect(),m=marks[0];
 const scale=w/stage.clientWidth,cell=box.width*scale/m.w;
 const origin=stage.getBoundingClientRect();
 const startX=(box.left-origin.left)*scale,startY=(box.top-origin.top)*h/stage.clientHeight;
 function tile(x,y,s){ctx.fillRect(Math.round(x),Math.round(y),Math.max(1,Math.round(x+s)-Math.round(x)),Math.max(1,Math.round(y+s)-Math.round(y)))}
 // Register the two shadow layers just before the stroke tiles settle.
 ctx.globalAlpha=ease(progress(t,3.48,3.9));
 for(const [dx,dy,col] of [[.65,1.45,'#1a193d'],[0,.8,'#cd839b']]){
  ctx.fillStyle=col;
  for(const [x,y] of m.cells)tile(startX+(x+dx)*cell,startY+(y+dy)*cell,cell)
 }
 for(const p of particles){
  const f=ease(progress(t-p.delay,2.68,3.65)),rise=Math.sin(f*Math.PI);
  const [tx,ty]=p.dest;
  const x=p.x+(startX+(tx+.5)*cell-p.x)*f+rise*p.offset;
  const y=p.y+(startY+(ty+.5)*cell-p.y)*f+rise*p.arch;
  const s=(unit+(cell-unit)*f)*(1-rise*.39);
  ctx.fillStyle='rgb('+p.rgb.map((c,i)=>Math.round(c+([255,242,217][i]-c)*f)).join(',')+')';
  ctx.globalAlpha=p.alpha+(1-p.alpha)*f;
  tile(x-s/2,y-s/2,s)
 }
 ctx.globalAlpha=1
}
function play(){
 pageTransition?.skipTransition();
 if(!intro.hidden&&introFrame)return;
 if($('#homePage').hidden){history.pushState(null,'','#home');renderRoute(false)}
 window.scrollTo(0,0);clearTimeout(nameTimer);nameplate(0);
 for(const a of $('#word').getAnimations({subtree:true}))a.cancel();
 const id=++token;
 intro.hidden=false;document.body.classList.add('loading');$('.site').inert=true;
 intro.focus({preventScroll:true});
 const start=performance.now();
 function frame(now){
  if(id!==token)return;
  const t=(now-start)/1000;
  if(t>=4.02)return dismiss();
  try{signatureAt(t);introFrame=requestAnimationFrame(frame)}catch(e){dismiss();console.error(e)}
 }
 timeout=setTimeout(dismiss,4900);introFrame=requestAnimationFrame(frame)
}
intro.onclick=dismiss;$('#replay').onclick=play;
document.addEventListener('keydown',e=>{
 if(!intro.hidden&&['Enter','Escape',' ','Tab'].includes(e.key)){e.preventDefault();dismiss()}
});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&!intro.hidden)dismiss()});
reduced.addEventListener('change',()=>{if(reduced.matches)dismiss();else cycleNames()});
// 0ms 瞬读上次缓存的云端内容，消除首屏闪烁与等待感，随后后台静默校准
try{
 const cached=JSON.parse(localStorage.getItem('pixel-room-cloud-v1')||'null');
 if(cached)data=sanitizeRoomContent(cached)
}catch{}
initSky();nameplate(0);update();renderRoute(false);hydrateCloud();
if(reduced.matches||(location.hash&&location.hash!=='#home'))dismiss();else play();
if(location.hash==='#rest')openCove(true);
