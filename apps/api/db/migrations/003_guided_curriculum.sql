-- T-03 original starter curriculum; content is not copied from official TOEFL materials.
INSERT INTO learning_modules (slug,title,skill,description,position,is_published) VALUES
('reading','Reading','reading','Read efficiently, identify key ideas, and support answers with evidence.',1,true),
('listening','Listening','listening','Follow spoken explanations, relationships, and changes in a speaker reasoning.',2,true),
('writing','Writing','writing','Develop clear, relevant responses with logical organization and accurate language.',3,true),
('speaking','Speaking','speaking','Organize spoken ideas, support them with details, and communicate clearly.',4,true)
ON CONFLICT (slug) DO UPDATE SET title=EXCLUDED.title,description=EXCLUDED.description,position=EXCLUDED.position,is_published=true;
