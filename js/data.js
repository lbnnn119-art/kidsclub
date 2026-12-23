window.KC56_MOCK_DATA = {
  users: [
    { id: 1, full_name: 'Смирнова Елена', email: 'elena@example.ru', phone: '+7 (903) 111-22-33', role: 'user' },
    { id: 2, full_name: 'Администратор центра', email: 'admin@kidsclub56.ru', phone: '+7 (3532) 00-00-00', role: 'admin' }
  ],

  services: [
    { id: 1, title: 'Мини-сад', age_group: '2.5-4', age_label: '2,5 – 4 года', duration_min: 180, price_month: 8900, price_single: 1200, icon_url: 'assets/prog-1.png', summary: 'Игры, творчество, прогулки и мягкая социализация в небольшой группе.' },
    { id: 2, title: 'Мама и малыш', age_group: '1-2.5', age_label: '1 – 2,5 года', duration_min: 45, price_month: 4400, price_single: 950, icon_url: 'assets/prog-2.png', summary: 'Пальчиковые игры, музыка, сенсорные коробочки и первые совместные открытия.' },
    { id: 3, title: 'Занятия с логопедом', age_group: '2.5-4', age_label: '2,5 – 6 лет', duration_min: 40, price_month: 5200, price_single: 1300, icon_url: 'assets/prog-3.png', summary: 'Запуск речи, артикуляционная гимнастика и постановка звуков в игровой форме.' },
    { id: 4, title: 'Творческая мастерская', age_group: '4-6', age_label: '3 – 6 лет', duration_min: 50, price_month: 4600, price_single: 1050, icon_url: 'assets/prog-4.png', summary: 'Гуашь, акварель, лепка из глины и пластилина, развитие фантазии и моторики.' },
    { id: 5, title: 'Подготовка к школе', age_group: '4-6', age_label: '5 – 7 лет', duration_min: 60, price_month: 5400, price_single: 1150, icon_url: 'assets/prog-5.png', summary: 'Чтение, счёт, логика, развитие усидчивости и интереса к учёбе без перегрузки.' },
    { id: 6, title: 'Игровой английский', age_group: '6+', age_label: '4 – 7 лет', duration_min: 45, price_month: 4800, price_single: 1100, icon_url: 'assets/prog-6.png', summary: 'Песенки, сказки и живые игры на английском языке без скучной зубрёжки.' }
  ],

  gallery: [
    { id: 1, service_id: 4, title: 'Творческая мастерская', subtitle: 'Рисуем, лепим и делаем поделки своими руками', photo_url: 'assets/photo-1.png' },
    { id: 2, service_id: 3, title: 'Развивающие игры', subtitle: 'Моторика, логика, речь и знакомство с окружающим миром', photo_url: 'assets/photo-2.png' },
    { id: 3, service_id: 1, title: 'Мини-сад и общение', subtitle: 'Тёплая компания сверстников и спокойная адаптация', photo_url: 'assets/photo-3.png' }
  ],

  reviews: [
    { id: 1, user_id: 1, service_id: 1, author_name: 'Мария', child_info: 'сын, 3 года', avatar_url: 'assets/avatar-1.png', rating: 5, comment_text: 'Сын идёт в мини-сад с удовольствием, воспитатели очень внимательные, атмосфера домашняя и спокойная.', created_at: '2026-11-12' },
    { id: 2, user_id: 1, service_id: 3, author_name: 'Екатерина', child_info: 'дочка, 4,5 года', avatar_url: 'assets/avatar-2.png', rating: 5, comment_text: 'За два месяца занятий с логопедом дочка стала говорить намного чётче и сама просится на уроки.', created_at: '2026-11-28' },
    { id: 3, user_id: 1, service_id: 4, author_name: 'Анастасия', child_info: 'сын, 5 лет', avatar_url: 'assets/avatar-3.png', rating: 5, comment_text: 'После творческой мастерской каждый раз приносим домой рисунки и поделки, педагог умеет увлечь каждого ребёнка.', created_at: '2026-12-05' }
  ]
};