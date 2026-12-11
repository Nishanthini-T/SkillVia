-- Initial SkillVia skill catalogue seed.
-- Safe to rerun: existing category and skill rows are left unchanged.
-- This script inserts data only; it does not create or alter tables.

INSERT INTO skill_categories (category_name, description)
VALUES
    ('Programming Languages', 'Languages used to build software, applications, and automation.'),
    ('Web Development', 'Frontend and backend skills for building web applications.'),
    ('Database Management', 'Relational, document, and in-memory database technologies.'),
    ('Data Science and AI/ML', 'Skills for analyzing data and building machine learning solutions.'),
    ('Design and Creativity', 'Visual design, user experience, and creative production skills.'),
    ('Tools and Technologies', 'Developer tools, platforms, and technologies used across projects.')
ON CONFLICT (category_name) DO NOTHING;

INSERT INTO skills (category_id, skill_name, description, created_at)
SELECT category.category_id, seed.skill_name, seed.description, CURRENT_TIMESTAMP
FROM (
    VALUES
        ('Programming Languages', 'Java', 'Object-oriented programming for applications and backend services.'),
        ('Programming Languages', 'Python', 'General-purpose programming for applications, automation, and data work.'),
        ('Programming Languages', 'C', 'Foundational systems programming and memory management.'),
        ('Programming Languages', 'C++', 'Systems and application programming with object-oriented and generic features.'),
        ('Programming Languages', 'C#', 'Application development with the .NET platform.'),
        ('Programming Languages', 'Go', 'Compiled programming for network services and concurrent applications.'),
        ('Programming Languages', 'Kotlin', 'Modern programming for JVM applications and Android development.'),
        ('Programming Languages', 'Rust', 'Systems programming focused on memory safety and performance.'),

        ('Web Development', 'HTML', 'Structuring content for websites and web applications.'),
        ('Web Development', 'CSS', 'Styling, layouts, and responsive design for the web.'),
        ('Web Development', 'JavaScript', 'Interactive browser experiences and server-side web development.'),
        ('Web Development', 'TypeScript', 'Typed JavaScript for maintainable frontend and backend applications.'),
        ('Web Development', 'React', 'Component-based user interface development.'),
        ('Web Development', 'Angular', 'Frontend application development with the Angular framework.'),
        ('Web Development', 'Node.js', 'JavaScript runtime for server-side applications and tooling.'),
        ('Web Development', 'Spring Boot', 'Java framework for building production-ready backend services.'),
        ('Web Development', 'REST API Development', 'Designing and implementing HTTP APIs.'),

        ('Database Management', 'PostgreSQL', 'Relational database design, SQL queries, and administration.'),
        ('Database Management', 'MySQL', 'Relational database development and administration.'),
        ('Database Management', 'MongoDB', 'Document database design and querying.'),
        ('Database Management', 'SQLite', 'Lightweight relational database development.'),
        ('Database Management', 'Redis', 'In-memory data structures, caching, and messaging.'),
        ('Database Management', 'SQL', 'Querying, joining, and transforming relational data.'),
        ('Database Management', 'Data Modeling', 'Designing schemas, relationships, and constraints for reliable data.'),

        ('Data Science and AI/ML', 'Machine Learning', 'Training and evaluating models to learn patterns from data.'),
        ('Data Science and AI/ML', 'Deep Learning', 'Neural network techniques for complex data and prediction tasks.'),
        ('Data Science and AI/ML', 'Data Analysis', 'Cleaning, exploring, and interpreting datasets.'),
        ('Data Science and AI/ML', 'Data Visualization', 'Communicating data insights with clear visual representations.'),
        ('Data Science and AI/ML', 'Statistics', 'Statistical methods for understanding data and uncertainty.'),
        ('Data Science and AI/ML', 'Power BI', 'Building interactive reports and business intelligence dashboards.'),
        ('Data Science and AI/ML', 'Tableau', 'Creating data visualizations and analytical dashboards.'),
        ('Data Science and AI/ML', 'TensorFlow', 'Developing and training machine learning models.'),
        ('Data Science and AI/ML', 'PyTorch', 'Building and experimenting with deep learning models.'),

        ('Design and Creativity', 'Figma', 'Collaborative interface design, prototyping, and handoff.'),
        ('Design and Creativity', 'UI Design', 'Designing clear and consistent user interfaces.'),
        ('Design and Creativity', 'UX Research', 'Understanding user needs through research and usability evaluation.'),
        ('Design and Creativity', 'Prototyping', 'Creating interactive models to explore and test product ideas.'),
        ('Design and Creativity', 'Graphic Design', 'Creating visual communication for digital and print media.'),
        ('Design and Creativity', 'Adobe Illustrator', 'Creating vector graphics, icons, and illustrations.'),
        ('Design and Creativity', 'Adobe Photoshop', 'Editing and composing raster images and visual assets.'),

        ('Tools and Technologies', 'Git', 'Tracking code changes and collaborating through version control.'),
        ('Tools and Technologies', 'GitHub', 'Hosting repositories and collaborating on software projects.'),
        ('Tools and Technologies', 'Docker', 'Packaging and running applications in containers.'),
        ('Tools and Technologies', 'Linux', 'Command-line use and administration of Linux systems.'),
        ('Tools and Technologies', 'Visual Studio Code', 'Editing code with extensions, debugging, and integrated tooling.'),
        ('Tools and Technologies', 'IntelliJ IDEA', 'Developing and debugging Java and JVM applications.'),
        ('Tools and Technologies', 'Postman', 'Testing and documenting HTTP APIs.'),
        ('Tools and Technologies', 'Amazon Web Services', 'Deploying and operating applications on AWS cloud services.'),
        ('Tools and Technologies', 'CI/CD', 'Automating build, test, and delivery workflows.')
) AS seed(category_name, skill_name, description)
JOIN skill_categories AS category
    ON category.category_name = seed.category_name
ON CONFLICT (category_id, skill_name) DO NOTHING;
