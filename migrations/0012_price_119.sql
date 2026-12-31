-- Dec 31 (Hakim): launch price RM119, normal RM159. Duo RM229, Squad RM109/pc for 5 or more.
UPDATE products SET price_sen = 11900, compare_at_sen = 15900 WHERE id = 'prd_varsity_burgundy';
UPDATE settings SET value = '[{"id":"solo","name":"Solo","pieces":1,"price_sen":11900},{"id":"duo","name":"Duo","pieces":2,"price_sen":22900},{"id":"squad","name":"Squad","pieces":5,"price_sen":54500,"flexible":true}]' WHERE key = 'packages';
