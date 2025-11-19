module.exports = {
    apps: [
        {
            name: 'next-app',
            script: 'server.js',
            env: {
                NODE_ENV: 'production',
                PORT: 3000
            },
            instances: 1,
            exec_mode: 'fork',
            autorestart: true,
            watch: false,
            max_memory_restart: '1G',
            error_file: './logs/next-error.log',
            out_file: './logs/next-out.log',
            log_date_format: 'YYYY-MM-DD HH:mm Z'
        },
        {
            name: 'sfu-server',
            script: 'mediasoup-server.js',
            env: {
                NODE_ENV: 'production',
                MEDIASOUP_PORT: 3001
            },
            instances: 1,
            exec_mode: 'fork',
            autorestart: true,
            watch: false,
            max_memory_restart: '2G',
            error_file: './logs/sfu-error.log',
            out_file: './logs/sfu-out.log',
            log_date_format: 'YYYY-MM-DD HH:mm Z'
        }
    ]
}
