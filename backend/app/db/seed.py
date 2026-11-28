import asyncio
from sqlalchemy import select, update

from app.core.security import hash_password
from app.db.session import AsyncSessionLocal
from app.models.entities import Admin, Poi, PoiTranslation, Tour, TourStop, VipVoucher, Zone


ZONES_SEED = [
    {
        "slug": "vinh-khanh-q4",
        "name_vi": "Phố Ẩm Thực Vĩnh Khánh (Quận 4)",
        "name_en": "Vinh Khanh Night Food Street (Dist. 4)",
        "province": "TP. Hồ Chí Minh",
        "description_vi": "Thiên đường ốc và hải sản đường phố sầm uất bậc nhất Sài Gòn về đêm.",
        "description_en": "Saigon's most iconic late-night street seafood and snail corridor.",
        "center_lat": 10.76090,
        "center_lng": 106.70370,
        "default_zoom": 16.4,
        "is_active": True,
    },
    {
        "slug": "ben-thanh-q1",
        "name_vi": "Khu Chợ Bến Thành & Phố Đi Bộ Nguyễn Huệ",
        "name_en": "Ben Thanh Market & Nguyen Hue Promenade",
        "province": "TP. Hồ Chí Minh",
        "description_vi": "Trái tim lịch sử, kiến trúc biểu tượng và ẩm thực đêm trung tâm Quận 1.",
        "description_en": "Historic central landmark, heritage architecture, and night street dining in District 1.",
        "center_lat": 10.77250,
        "center_lng": 106.69800,
        "default_zoom": 16.2,
        "is_active": True,
    },
    {
        "slug": "pho-co-hoi-an",
        "name_vi": "Phố Cổ Hội An & Chùa Cầu Di Sản",
        "name_en": "Hoi An Ancient Town & Japanese Covered Bridge",
        "province": "Quảng Nam",
        "description_vi": "Không gian di sản văn hóa thế giới bên dòng sông Hoài rực rỡ đèn lồng.",
        "description_en": "UNESCO World Heritage lantern-lit ancient port town along the Hoai River.",
        "center_lat": 15.87710,
        "center_lng": 108.32600,
        "default_zoom": 16.5,
        "is_active": True,
    },
    {
        "slug": "pho-co-ha-noi",
        "name_vi": "Phố Cổ 36 Phố Phường & Ngã Tư Tạ Hiện",
        "name_en": "Hanoi Old Quarter & Ta Hien Heritage Corner",
        "province": "Hà Nội",
        "description_vi": "Tinh hoa ẩm thực nghìn năm Thăng Long giữa lòng khu phố cổ Hoàn Kiếm.",
        "description_en": "Thousand-year culinary and architectural heritage in the heart of Hoan Kiem.",
        "center_lat": 21.03410,
        "center_lng": 105.85230,
        "default_zoom": 16.3,
        "is_active": True,
    },
]


POIS_SEED = [
    {
        "name": "Ốc Oanh Vĩnh Khánh",
        "specialty": "Ốc hương rang muối ớt, Sò điệp nướng mỡ hành, Càng ghẹ rang muối",
        "description_vi": "Biểu tượng hơn 20 năm của phố ẩm thực đêm Vĩnh Khánh với hương thơm bơ tỏi và muối ớt cay nồng đặc trưng Sài Gòn.",
        "tts_script_vi": "Chào mừng bạn đến với Ốc Oanh, một trong những quán ốc sầm uất và lâu đời nhất trên phố ẩm thực Vĩnh Khánh, Quận 4. Nổi tiếng với đĩa ốc hương rang muối ớt thơm lừng và càng ghẹ chắc thịt, nơi đây luôn nhộn nhịp thực khách từ chiều muộn đến tận khuya.",
        "latitude": 10.76135,
        "longitude": 106.70295,
        "radius": 35.0,
        "priority": 10,
        "address": "534 Vĩnh Khánh, Phường 8, Quận 4, TP.HCM",
        "category": "Ốc & Hải sản",
        "opening_hours": "16:00 - 02:00",
        "price_range": "80.000đ - 220.000đ",
        "image_url": "/uploads/seed/ooa.png",
        "translations": {
            "en": (
                "Oc Oanh Seafood & Snails",
                "Chili salt sea snails, Grilled scallops with scallion oil, Salt-roasted crab claws",
                "534 Vinh Khanh St, Ward 8, District 4, HCMC",
                "An iconic 20-year-old street seafood spot on Vinh Khanh Food Street famous for bold chili-salt and garlic-butter flavors.",
                "Welcome to Oc Oanh, one of the liveliest and most iconic snail restaurants on Vinh Khanh Food Street in District 4. Famous for sizzling chili-salt sea snails and meaty crab claws, this spot captures the true energy of Saigon night dining.",
            ),
            "ko": (
                "옥 오안 해산물 & 우렁이",
                "칠리솔트 소라구이, 파기름 가리비구이, 소금구이 게집게발",
                "호찌민시 4군 빈칸 거리 534",
                "마늘버터와 매콤한 칠리솔트 풍미로 유명한 빈칸 미식 거리의 20년 전통 대표 해산물 맛집입니다.",
                "호찌민 4군 빈칸 미식 거리에서 가장 활기찬 대표 맛집 옥 오안에 오신 것을 환영합니다. 매콤짭짤한 소라구이와 통통한 게집게발 요리로 저녁부터 늦은 밤까지 현지인과 여행객의 발길이 끊이지 않습니다.",
            ),
            "zh": (
                "阿莺螺店 (Ốc Oanh)",
                "椒盐香螺、葱油烤扇贝、椒盐蟹钳",
                "胡志明市第四郡永庆街534号",
                "永庆美食街拥有二十余年历史的代表性海鲜大排档，以浓郁蒜香黄油与椒盐风味闻名。",
                "欢迎来到阿莺螺店，这里是第四郡永庆美食街最具人气的海鲜名店之一。招牌椒盐香螺与饱满蟹钳香气扑鼻，让您尽情感受西贡热闹非凡的夜市文化。",
            ),
            "ja": (
                "オック・オアン (貝・海鮮料理)",
                "バイ貝のチリソルト炒め、ホタテのネギ油焼き、カニ爪の塩炒め",
                "ホーチミン市4区ヴィンカイン通り534番地",
                "ガーリックバターとピリ辛チリソルトの香りで知られる、ヴィンカイン美食通りを代表する老舗シーフード店です。",
                "ヴィンカイン美食通りで最も活気あふれる名店、オック・オアンへようこそ。香ばしいバイ貝のチリソルト炒めや身が詰まったカニ爪料理を味わいながら、サイゴンの熱い夜を満喫できます。",
            ),
        },
    },
    {
        "name": "Ốc Đào 2 Vĩnh Khánh",
        "specialty": "Ốc len xào dừa, Răng mực xào bơ tỏi, Nghêu hấp sả",
        "description_vi": "Thương hiệu ốc trứ danh Sài Gòn với hơn 50 món chế biến đậm đà, đặc biệt là sốt bơ tỏi chấm bánh mì nóng giòn.",
        "tts_script_vi": "Bạn đang đứng gần Ốc Đào 2 trên đường Vĩnh Khánh. Điểm làm nên tên tuổi của quán chính là món ốc len xào dừa béo ngậy và răng mực xào bơ vàng óng, chấm cùng ổ bánh mì Sài Gòn giòn rụm khó quên.",
        "latitude": 10.76168,
        "longitude": 106.70235,
        "radius": 30.0,
        "priority": 9,
        "address": "232/123 Vĩnh Khánh, Phường 10, Quận 4, TP.HCM",
        "category": "Ốc & Hải sản",
        "opening_hours": "11:00 - 23:30",
        "price_range": "60.000đ - 150.000đ",
        "image_url": "/uploads/seed/od.png",
        "translations": {
            "en": (
                "Oc Dao 2",
                "Mud creepers in coconut milk, Garlic-butter squid teeth, Steamed clams with lemongrass",
                "232/123 Vinh Khanh St, Ward 10, District 4, HCMC",
                "Beloved Saigon snail institution offering over 50 savory sauces, best paired with crispy baguette.",
                "You are near Oc Dao 2 on Vinh Khanh Street. Don't miss their creamy coconut-milk mud creepers and golden garlic-butter squid teeth dipped with warm crispy Saigon baguette.",
            ),
            "ko": (
                "옥 다오 2",
                "코코넛밀크 우렁이볶음, 갈릭버터 오징어입, 레몬그라스 조개찜",
                "호찌민시 4군 빈칸 거리 232/123",
                "바삭한 바게트와 찍어 먹는 진한 갈릭버터 소스로 사랑받는 사이공 전통 해산물 전문점입니다.",
                "빈칸 거리의 명소 옥 다오 2 근처에 도착하셨습니다. 고소한 코코넛밀크 우렁이볶음과 황금빛 갈릭버터 소스에 따뜻한 베트남 바게트를 곁들여 보세요.",
            ),
        },
    },
    {
        "name": "Ốc Vũ Quận 4",
        "specialty": "Ốc móng tay xào rau muống, Sò huyết xào sa tế, Hàu nướng phô mai",
        "description_vi": "Không gian rộng rãi ngay mặt tiền phố Vĩnh Khánh, thực đơn đa dạng với mức giá bình dân dễ chịu.",
        "tts_script_vi": "Phía trước bạn là quán Ốc Vũ, địa điểm tụ họp quen thuộc của giới trẻ Sài Gòn. Các món ốc móng tay xào rau muống tỏi phi và hàu nướng phô mai béo thơm tại đây luôn được phục vụ nóng hổi vừa thổi vừa ăn.",
        "latitude": 10.76102,
        "longitude": 106.70355,
        "radius": 30.0,
        "priority": 8,
        "address": "37 Vĩnh Khánh, Phường 8, Quận 4, TP.HCM",
        "category": "Ốc & Hải sản",
        "opening_hours": "15:30 - 01:30",
        "price_range": "50.000đ - 130.000đ",
        "image_url": "/uploads/seed/ov.png",
        "translations": {
            "en": (
                "Oc Vu Seafood",
                "Razor clams with morning glory, Satay blood cockles, Cheese-grilled oysters",
                "37 Vinh Khanh St, Ward 8, District 4, HCMC",
                "Spacious streetfront seating with wallet-friendly prices and fast wok-fried seafood.",
                "Ahead of you is Oc Vu, a favorite hangout for Saigon locals. Their wok-tossed razor clams with garlic morning glory and creamy cheese-grilled oysters are served piping hot.",
            ),
        },
    },
    {
        "name": "Ốc Thảo Vĩnh Khánh",
        "specialty": "Cua sốt trứng muối, Sò lông nướng mỡ hành, Nghêu hấp Thái",
        "description_vi": "Hải sản tươi sống chọn tại hồ với nước sốt trứng muối sánh mịn và nồi nghêu hấp Thái chua cay chuẩn vị.",
        "tts_script_vi": "Chào mừng bạn ghé qua Ốc Thảo Vĩnh Khánh. Nếu yêu thích vị béo mặn của sốt trứng muối quyện trên từng thớ thịt cua tươi hay vị chua cay sảng khoái của nghêu hấp Thái, đây chắc chắn là điểm dừng chân lý tưởng.",
        "latitude": 10.76065,
        "longitude": 106.70415,
        "radius": 30.0,
        "priority": 7,
        "address": "383 Vĩnh Khánh, Phường 8, Quận 4, TP.HCM",
        "category": "Ốc & Hải sản",
        "opening_hours": "16:00 - 01:00",
        "price_range": "55.000đ - 180.000đ",
        "image_url": "/uploads/seed/octhao1.png",
        "translations": {
            "en": (
                "Oc Thao Vinh Khanh",
                "Salted-egg yolk crab, Grilled ark clams, Thai-style steamed clams",
                "383 Vinh Khanh St, Ward 8, District 4, HCMC",
                "Fresh live seafood tanks featuring rich salted-egg crab sauce and tangy Thai-style steamed clams.",
                "Welcome to Oc Thao on Vinh Khanh Street. Known for velvety salted-egg crab and zesty Thai-style lemongrass clams, this is a wonderful stop on your culinary walk.",
            ),
        },
    },
    {
        "name": "Thế Giới Bạch Tuộc & Xiên Nướng Khói Lửa",
        "specialty": "Bạch tuộc nướng sa tế, Chân gà nướng mật ong, Ba rọi xiên nướng",
        "description_vi": "Bếp than hồng rực lửa suốt đêm với bạch tuộc giòn sần sật ướp sa tế cay thơm lừng cả góc phố.",
        "tts_script_vi": "Hương thơm quyến rũ từ bếp than hồng ngay góc phố chính là Thế Giới Bạch Tuộc và Xiên Nướng Vĩnh Khánh. Từng râu bạch tuộc tươi giòn ướp sa tế mật ong nướng xém cạnh chấm muối ớt xanh sẽ đánh thức mọi giác quan của bạn.",
        "latitude": 10.76032,
        "longitude": 106.70472,
        "radius": 30.0,
        "priority": 8,
        "address": "412 Vĩnh Khánh, Phường 8, Quận 4, TP.HCM",
        "category": "Đồ nướng & Xiên que",
        "opening_hours": "17:00 - 02:30",
        "price_range": "35.000đ - 140.000đ",
        "image_url": "/uploads/seed/bachtuotnuongsate.png",
        "translations": {
            "en": (
                "Charcoal Octopus & Street Skewers",
                "Satay grilled octopus, Honey-glazed chicken feet, BBQ pork belly skewers",
                "412 Vinh Khanh St, Ward 8, District 4, HCMC",
                "Open charcoal grills serving smoky, tender satay octopus and street-style skewers with green chili dip.",
                "Follow the smoky aroma of glowing charcoal to Vinh Khanh's Octopus and BBQ Skewer corner. Crisp-tender satay octopus dipped in tangy green chili-lime sauce is a quintessential street food treat.",
            ),
        },
    },
    {
        "name": "Lẩu Nướng Tư Vũ",
        "specialty": "Lẩu hải sản chua cay 2 ngăn, Bò tảng sốt phô mai, Tôm nướng muối ớt",
        "description_vi": "Điểm hẹn lý tưởng cho nhóm bạn với nồi lẩu 2 ngăn nghi ngút khói và bàn nướng tại chỗ sôi động.",
        "tts_script_vi": "Bạn đang đi ngang qua Lẩu Nướng Tư Vũ. Sau khi thưởng thức các món ốc khai vị, ngồi quây quần bên nồi lẩu hải sản chua cay nóng hổi cùng đĩa bò nướng xèo xèo tại bàn là trải nghiệm trọn vẹn cho buổi tối Quận 4.",
        "latitude": 10.75998,
        "longitude": 106.70525,
        "radius": 32.0,
        "priority": 7,
        "address": "468 Vĩnh Khánh, Phường 8, Quận 4, TP.HCM",
        "category": "Lẩu & Nướng",
        "opening_hours": "16:30 - 02:00",
        "price_range": "120.000đ - 280.000đ",
        "image_url": "/uploads/seed/lntv.png",
        "translations": {
            "en": (
                "Tu Vu Hotpot & Tabletop BBQ",
                "Dual-broth seafood hotpot, Sizzling cheese beef, Salt-chili grilled prawns",
                "468 Vinh Khanh St, Ward 8, District 4, HCMC",
                "Lively group dining spot combining bubbling Thai seafood hotpot and sizzling tabletop grill.",
                "Here stands Tu Vu Hotpot and Grill. Gathering around a bubbling two-flavor seafood hotpot and sizzling beef skillet is the ultimate way to wrap up a feast in District 4.",
            ),
        },
    },
    {
        "name": "Sushi Ko Vĩnh Khánh",
        "specialty": "Sashimi cá hồi tươi, Cơm cuộn lươn nướng, Salad rong biển trứng cua",
        "description_vi": "Làn gió ẩm thực Nhật Bản bình dân giữa lòng phố ốc Quận 4 với nguyên liệu tươi mới mỗi ngày.",
        "tts_script_vi": "Giữa thiên đường ốc Sài Gòn, Sushi Ko mang đến một nét chấm phá thú vị với phong cách quán Nhật đường phố. Sashimi cá hồi mát lạnh và những cuộn maki đầy đặn có mức giá vô cùng thân thiện.",
        "latitude": 10.76188,
        "longitude": 106.70195,
        "radius": 28.0,
        "priority": 6,
        "address": "122 Vĩnh Khánh, Phường 10, Quận 4, TP.HCM",
        "category": "Món Nhật Đường Phố",
        "opening_hours": "16:00 - 23:00",
        "price_range": "45.000đ - 160.000đ",
        "image_url": "/uploads/seed/ssk.png",
        "translations": {
            "en": (
                "Sushi Ko Street Izakaya",
                "Fresh salmon sashimi, Grilled unagi rolls, Tobiko seaweed salad",
                "122 Vinh Khanh St, Ward 10, District 4, HCMC",
                "Casual street-side Japanese sushi & sashimi bar right at the gateway of Vinh Khanh Street.",
                "Right in the heart of Saigon's snail paradise, Sushi Ko offers a refreshing street-side Izakaya vibe with chilled salmon sashimi and generous maki rolls at local prices.",
            ),
        },
    },
    {
        "name": "Ốc Phát Vĩnh Khánh",
        "specialty": "Sò dương nướng mỡ hành, Ốc hương xào bơ cay, Chân gà hấp hành",
        "description_vi": "Quán ốc gia truyền đậm vị miền Nam, nổi bật với nước mắm gừng sả pha kẹo thơm nồng.",
        "tts_script_vi": "Chào mừng bạn đến với Ốc Phát. Bí quyết giữ chân thực khách của quán nằm ở chén nước mắm gừng sả giã tay sánh đặc, chấm cùng sò dương nướng mỡ hành đậu phộng bùi béo thơm ngon.",
        "latitude": 10.75965,
        "longitude": 106.70578,
        "radius": 30.0,
        "priority": 6,
        "address": "510 Vĩnh Khánh, Phường 8, Quận 4, TP.HCM",
        "category": "Ốc & Hải sản",
        "opening_hours": "16:00 - 01:00",
        "price_range": "50.000đ - 140.000đ",
        "image_url": "/uploads/seed/oc_phat_a.png",
        "translations": {
            "en": (
                "Oc Phat Traditional Snails",
                "Grilled giant clams with scallion oil, Spicy butter sea snails, Steamed chicken feet",
                "510 Vinh Khanh St, Ward 8, District 4, HCMC",
                "Family-run Southern-style snail spot famous for hand-pounded ginger-lemongrass dipping sauce.",
                "Welcome to Oc Phat. Their secret lies in the thick, aromatic ginger-lemongrass fish sauce paired with peanut-topped grilled clams fresh off the coals.",
            ),
        },
    },
]


EXTRA_ZONES_POIS = {
    "ben-thanh-q1": [
        {
            "name": "Cổng Nam Chợ Bến Thành",
            "specialty": "Kiến trúc tháp đồng hồ 1914, Chè Sài Gòn, Bánh bèo Huế xưa",
            "description_vi": "Biểu tượng lịch sử hơn 110 năm tuổi nằm ngay giao lộ trung tâm Quận 1, TP. Hồ Chí Minh.",
            "tts_script_vi": "Chào mừng bạn đến với Cổng Nam Chợ Bến Thành, công trình biểu tượng gắn liền với lịch sử Sài Gòn từ năm 1914. Bên trong lòng chợ là thiên đường ẩm thực truyền thống ba miền nhộn nhịp suốt cả ngày.",
            "latitude": 10.77211,
            "longitude": 106.69827,
            "radius": 40.0,
            "priority": 10,
            "address": "Quảng trường Quách Thị Trang, Quận 1, TP.HCM",
            "category": "Di tích & Ẩm thực",
            "opening_hours": "06:00 - 22:00",
            "price_range": "40.000đ - 150.000đ",
            "image_url": "/uploads/seed/hero_vinh_khanh.jpg",
            "translations": {
                "en": (
                    "Ben Thanh Market South Clocktower",
                    "1914 Heritage Clocktower, Traditional Southern Sweet Soup, Banh Beo",
                    "Quach Thi Trang Square, District 1, HCMC",
                    "Saigon's iconic 1914 clocktower landmark housing vibrant local food stalls and crafts.",
                    "Welcome to the South Gate of Ben Thanh Market, Saigon's beloved architectural emblem since 1914. Step inside to experience authentic Vietnamese market delicacies.",
                ),
            },
        },
        {
            "name": "Phố Ẩm Thực Đêm Phan Chu Trinh",
            "specialty": "Phở Sài Gòn đêm, Bánh xèo giòn, Hải sản nướng vỉa hè",
            "description_vi": "Tuyến phố ẩm thực đêm sôi động nằm sát hông Tây Chợ Bến Thành khi thành phố lên đèn.",
            "tts_script_vi": "Bạn đang dạo bước tại tuyến phố đêm Phan Chu Trinh ngay cạnh Chợ Bến Thành. Từ sau 18 giờ tối, con phố biến thành không gian ẩm thực ngoài trời rực rỡ ánh đèn và hương vị truyền thống.",
            "latitude": 10.77285,
            "longitude": 106.69755,
            "radius": 35.0,
            "priority": 9,
            "address": "Đường Phan Chu Trinh, Phường Bến Thành, Quận 1, TP.HCM",
            "category": "Phố Đêm",
            "opening_hours": "18:00 - 00:30",
            "price_range": "55.000đ - 200.000đ",
            "image_url": "/uploads/seed/lauhaisan.png",
            "translations": {
                "en": (
                    "Phan Chu Trinh Night Food Lane",
                    "Late-night Saigon Pho, Crispy Banh Xeo Pancakes, Street Grill",
                    "Phan Chu Trinh St, District 1, HCMC",
                    "Open-air night dining street right beside the West Gate of Ben Thanh Market.",
                    "You are walking along Phan Chu Trinh Night Food Lane beside Ben Thanh Market, where open-air stalls light up after 6 PM with sizzling Vietnamese street classics.",
                ),
            },
        },
    ],
    "pho-co-hoi-an": [
        {
            "name": "Chùa Cầu Hội An (Lai Viễn Kiều)",
            "specialty": "Kiến trúc gỗ thế kỷ XVII, Biểu tượng Di sản Thế giới Hội An",
            "description_vi": "Viên ngọc kiến trúc hơn 400 năm tuổi vắt ngang dòng kênh cổ nối liền phố Trần Phú và Nguyễn Thị Minh Khai.",
            "tts_script_vi": "Trước mắt bạn là Chùa Cầu Hội An, còn gọi là Lai Viễn Kiều, kiệt tác kiến trúc giao thoa Việt, Nhật, Hoa từ đầu thế kỷ mười bảy và là trái tim của thương cảng cổ Hội An.",
            "latitude": 15.87712,
            "longitude": 108.32611,
            "radius": 38.0,
            "priority": 10,
            "address": "Nguyễn Thị Minh Khai, Phường Minh An, Hội An, Quảng Nam",
            "category": "Di sản Văn hóa",
            "opening_hours": "07:00 - 21:30",
            "price_range": "Tham quan tự do",
            "image_url": "/uploads/seed/hero_vinh_khanh.jpg",
            "translations": {
                "en": (
                    "Japanese Covered Bridge (Chua Cau)",
                    "17th-century timber bridge temple, UNESCO Heritage Emblem",
                    "Nguyen Thi Minh Khai St, Minh An Ward, Hoi An",
                    "The 400-year-old architectural jewel of Hoi An Ancient Town spanning a tranquil canal.",
                    "Before you stands Chua Cau, the iconic 17th-century Japanese Covered Bridge that symbolizes the cultural harmony of Hoi An's historic trading port.",
                ),
            },
        },
        {
            "name": "Cao Lầu & Bánh Mì Phố Cổ Hội An",
            "specialty": "Cao lầu sợi tro củi Tràm, Bánh mì Phượng giòn rụm, Nước Mót thảo mộc",
            "description_vi": "Điểm dừng chân ẩm thực đặc trưng xứ Quảng với sợi mì Cao Lầu dai giòn và ly trà thảo mộc thanh mát.",
            "tts_script_vi": "Chào mừng bạn ghé trạm ẩm thực Phố Cổ Hội An. Đừng bỏ lỡ tô Cao Lầu đậm đà thịt xíu cùng ổ bánh mì nướng than giòn rụm và ly nước thảo mộc sả chanh thơm dịu.",
            "latitude": 15.87795,
            "longitude": 108.32805,
            "radius": 32.0,
            "priority": 9,
            "address": "2B Phan Chu Trinh, Phường Minh An, Hội An, Quảng Nam",
            "category": "Ẩm thực Di sản",
            "opening_hours": "07:30 - 21:30",
            "price_range": "30.000đ - 65.000đ",
            "image_url": "/uploads/seed/od.png",
            "translations": {
                "en": (
                    "Hoi An Heritage Cao Lau & Banh Mi Stop",
                    "Signature Cao Lau noodles, Charcoal-toasted Banh Mi, Lemongrass lotus herbal tea",
                    "2B Phan Chu Trinh St, Hoi An, Quang Nam",
                    "Authentic Quang Nam culinary stop serving chewy Cao Lau noodles and crispy artisan Banh Mi.",
                    "Welcome to Hoi An's culinary heritage corner, famous for smoky char-siu Cao Lau noodles, crispy charcoal-baked Banh Mi, and fragrant herbal lotus tea.",
                ),
            },
        },
    ],
    "pho-co-ha-noi": [
        {
            "name": "Ngã Tư Quốc Tế Tạ Hiện – Lương Ngọc Quyến",
            "specialty": "Bia hơi phố cổ Hà Nội, Chim cút nướng mật ong, Phô mai que",
            "description_vi": "Giao lộ không ngủ mang kiến trúc Pháp cổ đặc trưng giữa lòng 36 phố phường Hà Nội.",
            "tts_script_vi": "Chào mừng bạn đến với Ngã tư Tạ Hiện – Lương Ngọc Quyến, con phố giao thoa văn hóa sôi động bậc nhất Phố Cổ Hà Nội với những dãy nhà kiến trúc Đông Dương cổ kính.",
            "latitude": 21.03445,
            "longitude": 105.85212,
            "radius": 35.0,
            "priority": 10,
            "address": "Phố Tạ Hiện, Phường Hàng Buồm, Quận Hoàn Kiếm, Hà Nội",
            "category": "Phố Cổ & Ẩm thực",
            "opening_hours": "16:00 - 01:00",
            "price_range": "30.000đ - 120.000đ",
            "image_url": "/uploads/seed/bachtuotnuongsate.png",
            "translations": {
                "en": (
                    "Ta Hien Heritage Beer & Street Corner",
                    "Fresh Hanoi Bia Hoi, Honey-grilled quail, Old Quarter colonial shophouses",
                    "Ta Hien St, Hang Buom Ward, Hoan Kiem, Hanoi",
                    "Vibrant sleepless crossroads lined with historic French-Indochina shophouses in Hanoi's Old Quarter.",
                    "Welcome to Ta Hien Corner in the heart of Hanoi's 36 Old Quarter streets, where century-old colonial shophouses meet lively evening street dining.",
                ),
            },
        },
    ],
}


async def run_seed() -> None:
    async with AsyncSessionLocal() as db:
        admin_exists = await db.scalar(select(Admin).where(Admin.username == "admin"))
        if not admin_exists:
            db.add(
                Admin(
                    username="admin",
                    password_hash=hash_password("admin123"),
                    full_name="Quản trị viên VNGUIDE",
                    is_active=True,
                )
            )
            print("[Seed] Đã tạo tài khoản Admin mặc định (admin / admin123)")

        # Seed / Ensure Nationwide Zones
        zones_by_slug: dict[str, Zone] = {}
        for z_data in ZONES_SEED:
            z = await db.scalar(select(Zone).where(Zone.slug == z_data["slug"]))
            if not z:
                z = Zone(**z_data)
                db.add(z)
                await db.flush()
                print(f"[Seed] Đã tạo Zone: {z.province} — {z.name_vi}")
            zones_by_slug[z.slug] = z

        vk_zone = zones_by_slug["vinh-khanh-q4"]

        # Link any existing legacy POIs/Tours without zone_id to Vinh Khanh Q4
        await db.execute(update(Poi).where(Poi.zone_id.is_(None)).values(zone_id=vk_zone.id))
        await db.execute(update(Tour).where(Tour.zone_id.is_(None)).values(zone_id=vk_zone.id))

        existing_vk_poi = await db.scalar(select(Poi).where(Poi.zone_id == vk_zone.id).limit(1))
        if not existing_vk_poi:
            created_pois: list[Poi] = []
            for item in POIS_SEED:
                translations_map = item["translations"]
                poi_fields = {k: v for k, v in item.items() if k != "translations"}
                poi = Poi(zone_id=vk_zone.id, **poi_fields)
                db.add(poi)
                await db.flush()

                for lang_code, (t_name, t_spec, t_addr, t_desc, t_tts) in translations_map.items():
                    db.add(
                        PoiTranslation(
                            poi_id=poi.id,
                            language_code=lang_code,
                            translated_name=t_name,
                            translated_specialty=t_spec,
                            translated_address=t_addr,
                            translated_description=t_desc,
                            translated_tts_script=t_tts,
                        )
                    )
                created_pois.append(poi)

            await db.flush()

            tour_basic = Tour(
                zone_id=vk_zone.id,
                title_vi="Lộ Trình Tinh Hoa Ốc Sài Gòn (Cơ bản)",
                title_en="Classic Saigon Snail Trail",
                description_vi="Hành trình dạo bộ 90 phút qua 3 quán ốc biểu tượng nhất phố Vĩnh Khánh dành cho người mới bắt đầu.",
                description_en="A 90-minute walking trail visiting the 3 most iconic snail spots on Vinh Khanh Street.",
                cover_image_url="/uploads/seed/hero_vinh_khanh.jpg",
                estimated_duration_min=90,
                is_premium=False,
                is_active=True,
            )
            db.add(tour_basic)
            await db.flush()
            db.add_all(
                [
                    TourStop(
                        tour_id=tour_basic.id,
                        poi_id=created_pois[1].id,
                        stop_order=1,
                        dish_recommendation="Khai vị Ốc len xào dừa & bánh mì bơ tỏi",
                    ),
                    TourStop(
                        tour_id=tour_basic.id,
                        poi_id=created_pois[0].id,
                        stop_order=2,
                        dish_recommendation="Món chính Ốc hương rang muối ớt & Càng ghẹ",
                    ),
                    TourStop(
                        tour_id=tour_basic.id,
                        poi_id=created_pois[2].id,
                        stop_order=3,
                        dish_recommendation="Ốc móng tay xào rau muống & Hàu phô mai",
                    ),
                ]
            )

            tour_vip = Tour(
                zone_id=vk_zone.id,
                title_vi="VIP Night Food Tour: Trọn Vẹn Đêm Vĩnh Khánh",
                title_en="VIP Insider Night Feast — Full 5-Stop Experience",
                description_vi="Lộ trình đặc quyền VIP 5 trạm dừng chân kết hợp hoàn hảo từ Khai vị Nhật, Đỉnh cao Hải sản, Xiên nướng than hồng đến Lẩu khuya bản địa.",
                description_en="Exclusive 5-stop insider route blending street Izakaya starters, signature snails, charcoal octopus skewers, and late-night seafood hotpot.",
                cover_image_url="/uploads/seed/lauhaisan.png",
                estimated_duration_min=150,
                is_premium=True,
                is_active=True,
            )
            db.add(tour_vip)
            await db.flush()
            db.add_all(
                [
                    TourStop(
                        tour_id=tour_vip.id,
                        poi_id=created_pois[6].id,
                        stop_order=1,
                        dish_recommendation="Trạm 1 (Khai vị): Sashimi cá hồi mát lạnh mở màn",
                    ),
                    TourStop(
                        tour_id=tour_vip.id,
                        poi_id=created_pois[0].id,
                        stop_order=2,
                        dish_recommendation="Trạm 2 (Tâm điểm): Ốc hương rang muối ớt Ốc Oanh",
                    ),
                    TourStop(
                        tour_id=tour_vip.id,
                        poi_id=created_pois[3].id,
                        stop_order=3,
                        dish_recommendation="Trạm 3: Cua sốt trứng muối sánh mịn tại Ốc Thảo",
                    ),
                    TourStop(
                        tour_id=tour_vip.id,
                        poi_id=created_pois[4].id,
                        stop_order=4,
                        dish_recommendation="Trạm 4: Bạch tuộc nướng sa tế than hồng chấm muối ớt xanh",
                    ),
                    TourStop(
                        tour_id=tour_vip.id,
                        poi_id=created_pois[5].id,
                        stop_order=5,
                        dish_recommendation="Trạm 5 (Kết màn): Lẩu hải sản chua cay 2 ngăn nóng hổi",
                    ),
                ]
            )
            print(f"[Seed] Đã nạp {len(created_pois)} quán ăn Vĩnh Khánh + đa ngôn ngữ + 2 lộ trình Tour.")

        # Seed sample POIs for other nationwide Zones if they currently have 0 POIs
        for z_slug, extra_pois in EXTRA_ZONES_POIS.items():
            zone_obj = zones_by_slug.get(z_slug)
            if not zone_obj:
                continue
            has_poi = await db.scalar(select(Poi).where(Poi.zone_id == zone_obj.id).limit(1))
            if not has_poi:
                for item in extra_pois:
                    translations_map = item.get("translations", {})
                    poi_fields = {k: v for k, v in item.items() if k != "translations"}
                    poi = Poi(zone_id=zone_obj.id, **poi_fields)
                    db.add(poi)
                    await db.flush()
                    for lang_code, (t_name, t_spec, t_addr, t_desc, t_tts) in translations_map.items():
                        db.add(
                            PoiTranslation(
                                poi_id=poi.id,
                                language_code=lang_code,
                                translated_name=t_name,
                                translated_specialty=t_spec,
                                translated_address=t_addr,
                                translated_description=t_desc,
                                translated_tts_script=t_tts,
                            )
                        )
                print(f"[Seed] Đã nạp điểm đến mẫu cho Zone '{z_slug}'.")

        existing_voucher = await db.scalar(select(VipVoucher).where(VipVoucher.code == "VINHKHANH-VIP-2026"))
        if not existing_voucher:
            db.add(
                VipVoucher(
                    code="VINHKHANH-VIP-2026",
                    max_uses=100,
                    used_count=0,
                    is_active=True,
                    note="Mã QR Voucher trải nghiệm VIP mẫu toàn hệ thống VNGUIDE",
                )
            )
            print("[Seed] Đã tạo mã Voucher VIP mẫu: VINHKHANH-VIP-2026")

        await db.commit()


if __name__ == "__main__":
    asyncio.run(run_seed())
